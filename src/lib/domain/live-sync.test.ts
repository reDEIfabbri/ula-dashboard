import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockApi } from '../api/mock/index.ts';
import type { DaemonEvent, DaemonSnapshot } from '../api/types.ts';
import { LiveSync, OPEN_TIMEOUT_MS, POLL_MS, SAFETY_POLL_MS, WAKE_DEBOUNCE_MS, wakeOn, type Subscribe } from './live-sync.ts';

/** A stream the test drives by hand. */
function fakeStream() {
	const s = {
		onEvent: undefined as ((e: DaemonEvent) => void) | undefined,
		onError: undefined as ((err: unknown) => void) | undefined,
		onOpen: undefined as (() => void) | undefined,
		closed: 0
	};
	const subscribe = vi.fn<Subscribe>((onEvent, onError, onOpen) => {
		Object.assign(s, { onEvent, onError, onOpen });
		return () => void s.closed++;
	});
	return Object.assign(s, { subscribe });
}

const snap = (id: string) => ({ tasks: [{ id }] }) as unknown as DaemonSnapshot;

describe('LiveSync', () => {
	beforeEach(() => void vi.useFakeTimers());
	afterEach(() => void vi.useRealTimers());

	it('polls every POLL_MS without a stream', () => {
		const refresh = vi.fn();
		const sync = new LiveSync({ refresh, apply: vi.fn() });
		sync.start();
		expect(sync.mode).toBe('polling');
		vi.advanceTimersByTime(POLL_MS * 3);
		expect(refresh).toHaveBeenCalledTimes(3);
		sync.stop();
		vi.advanceTimersByTime(POLL_MS * 3);
		expect(refresh).toHaveBeenCalledTimes(3);
	});

	it('applies pushed snapshots and still refreshes every SAFETY_POLL_MS while the stream is open', () => {
		const s = fakeStream();
		const refresh = vi.fn();
		const apply = vi.fn();
		const sync = new LiveSync({ refresh, apply, subscribe: s.subscribe });
		sync.start();
		s.onOpen!();
		expect(sync.mode).toBe('stream');
		s.onEvent!({ type: 'snapshot', data: snap('task-1') });
		expect(apply).toHaveBeenCalledWith(snap('task-1'));
		// A silent stream: nothing pushed, the page still catches up.
		vi.advanceTimersByTime(SAFETY_POLL_MS - 1);
		expect(refresh).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(refresh).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(OPEN_TIMEOUT_MS);
		expect(sync.mode).toBe('stream');
	});

	it('switches to polling when the stream does not open in time', () => {
		const s = fakeStream();
		const refresh = vi.fn();
		const sync = new LiveSync({ refresh, apply: vi.fn(), subscribe: s.subscribe });
		sync.start();
		vi.advanceTimersByTime(OPEN_TIMEOUT_MS);
		expect(sync.mode).toBe('polling');
		expect(s.closed).toBe(1);
		vi.advanceTimersByTime(POLL_MS);
		expect(refresh).toHaveBeenCalledTimes(1);
		// A late open or event from the dropped stream changes nothing.
		s.onOpen!();
		s.onEvent!({ type: 'snapshot', data: snap('late') });
		expect(sync.mode).toBe('polling');
	});

	it('closes the stream and polls after an error', () => {
		const s = fakeStream();
		const refresh = vi.fn();
		const apply = vi.fn();
		const sync = new LiveSync({ refresh, apply, subscribe: s.subscribe });
		sync.start();
		s.onOpen!();
		s.onError!(new Event('error'));
		expect(sync.mode).toBe('polling');
		expect(s.closed).toBe(1);
		vi.advanceTimersByTime(POLL_MS * 2);
		expect(refresh).toHaveBeenCalledTimes(2);
		s.onEvent!({ type: 'snapshot', data: snap('stale') });
		expect(apply).not.toHaveBeenCalled();
	});

	it('handles a stream that fails while subscribing', () => {
		const closed = vi.fn();
		const sync = new LiveSync({
			refresh: vi.fn(),
			apply: vi.fn(),
			subscribe: (_e, onError) => {
				onError(new Error('no EventSource'));
				return closed;
			}
		});
		sync.start();
		expect(sync.mode).toBe('polling');
		expect(closed).toHaveBeenCalledTimes(1);
	});

	it('refreshes once per wake burst, and not after stop', () => {
		const refresh = vi.fn();
		const sync = new LiveSync({ refresh, apply: vi.fn(), subscribe: fakeStream().subscribe });
		sync.start();
		sync.wake();
		sync.wake();
		expect(refresh).toHaveBeenCalledTimes(1);
		vi.advanceTimersByTime(WAKE_DEBOUNCE_MS);
		sync.wake();
		expect(refresh).toHaveBeenCalledTimes(2);
		sync.stop();
		vi.advanceTimersByTime(WAKE_DEBOUNCE_MS);
		sync.wake();
		expect(refresh).toHaveBeenCalledTimes(2);
	});

	it('closes the old stream when started again', () => {
		const s = fakeStream();
		const sync = new LiveSync({ refresh: vi.fn(), apply: vi.fn(), subscribe: s.subscribe });
		sync.start();
		sync.start();
		expect(s.closed).toBe(1);
		expect(s.subscribe).toHaveBeenCalledTimes(2);
	});
});

describe('wakeOn', () => {
	it('wakes on focus, online, pageshow and the tab becoming visible', () => {
		const win = new EventTarget();
		const doc = Object.assign(new EventTarget(), { visibilityState: 'hidden' });
		const wake = vi.fn();
		const off = wakeOn(win, doc, wake);
		for (const e of ['focus', 'online', 'pageshow']) win.dispatchEvent(new Event(e));
		doc.dispatchEvent(new Event('visibilitychange'));
		expect(wake).toHaveBeenCalledTimes(3);
		doc.visibilityState = 'visible';
		doc.dispatchEvent(new Event('visibilitychange'));
		expect(wake).toHaveBeenCalledTimes(4);
		off();
		win.dispatchEvent(new Event('focus'));
		doc.dispatchEvent(new Event('visibilitychange'));
		expect(wake).toHaveBeenCalledTimes(4);
	});
});

describe('mock event stream', () => {
	beforeEach(() => void vi.useFakeTimers());
	afterEach(() => void vi.useRealTimers());

	it('sends a snapshot on connect and again when a task appears, as ulad does', async () => {
		const api = createMockApi();
		const events: DaemonEvent[] = [];
		const onOpen = vi.fn();
		const close = api.system.subscribe((e) => events.push(e), vi.fn(), onOpen);
		vi.advanceTimersByTime(50);
		expect(onOpen).toHaveBeenCalledTimes(1);
		expect(events).toHaveLength(1);
		const before = events.length;
		// No change, no event.
		vi.advanceTimersByTime(1000);
		expect(events).toHaveLength(before);
		// A task started elsewhere (here through the API, like `ula ask` from the CLI).
		const submitted = api.tasks.submit('show disk usage');
		await vi.advanceTimersByTimeAsync(1000);
		const t = await submitted;
		const last = events.at(-1)!;
		expect(last.type).toBe('snapshot');
		expect(last.type === 'snapshot' && (last.data.tasks ?? []).some((x) => x.id === t.id)).toBe(true);
		close();
		const n = events.length;
		await vi.advanceTimersByTimeAsync(10_000);
		expect(events).toHaveLength(n);
	});
});
