import type { DaemonEvent, DaemonSnapshot } from '../api/types.ts';

/** Polling interval when there is no event stream. */
export const POLL_MS = 2500;
/** While the stream is open, /api/tasks is still fetched this often. */
export const SAFETY_POLL_MS = 30_000;
/** A stream that has not opened by then is dropped for polling. */
export const OPEN_TIMEOUT_MS = 5000;
/** Wake signals closer together than this (focus + visibilitychange) refresh once. */
export const WAKE_DEBOUNCE_MS = 1000;

export type Subscribe = (
	onEvent: (e: DaemonEvent) => void,
	onError: (err: unknown) => void,
	onOpen: () => void
) => () => void;

export type SyncMode = 'idle' | 'connecting' | 'stream' | 'polling';

export interface LiveSyncOptions {
	/** Fetch GET /api/tasks and apply it. */
	refresh: () => unknown;
	/** Apply a snapshot pushed by the stream. */
	apply: (s: DaemonSnapshot) => void;
	/** The event stream, or undefined when ulad does not advertise `events_sse`. */
	subscribe?: Subscribe;
}

/**
 * Keeps the daemon snapshot current (D13: tasks started from the CLI did not
 * show until a manual reload).
 *
 * ulad's GET /api/events (internal/webui/events.go, checked at 4f15c1d) sends a
 * snapshot on connect and whenever it changes, and `: keep-alive` comments the
 * page never sees. A stream that has gone silent (stalled SSH tunnel, sleep,
 * browser connection limit) therefore looks the same as an idle daemon. So:
 *
 * - while the stream is open, /api/tasks is still fetched every SAFETY_POLL_MS;
 * - a stream that has not opened after OPEN_TIMEOUT_MS is closed, and polling starts;
 * - a stream error closes the stream, and polling starts (every POLL_MS);
 * - wake() (tab shown, window focused, network back, page restored) refreshes at once.
 */
export class LiveSync {
	mode: SyncMode = 'idle';

	#opts: LiveSyncOptions;
	#timer: ReturnType<typeof setInterval> | undefined;
	#openTimer: ReturnType<typeof setTimeout> | undefined;
	#unsubscribe: (() => void) | undefined;
	#stream: object | undefined;
	#lastWake = -Infinity;

	constructor(opts: LiveSyncOptions) {
		this.#opts = opts;
	}

	start() {
		this.stop();
		const { subscribe, apply, refresh } = this.#opts;
		if (!subscribe) {
			this.#poll();
			return;
		}
		this.mode = 'connecting';
		this.#openTimer = setTimeout(() => {
			if (this.mode === 'connecting') this.#poll();
		}, OPEN_TIMEOUT_MS);
		// Callbacks from a stream that has since been replaced or closed are ignored.
		const token = {};
		this.#stream = token;
		const current = () => this.#stream === token;
		const unsubscribe = subscribe(
			(e) => {
				if (!current()) return;
				if (e.type === 'snapshot') apply(e.data);
				else void refresh();
			},
			() => {
				if (current()) this.#poll();
			},
			() => {
				if (!current() || this.mode !== 'connecting') return;
				clearTimeout(this.#openTimer);
				this.mode = 'stream';
				this.#every(SAFETY_POLL_MS);
			}
		);
		// A stream that failed while subscribing has already switched to polling.
		if (current()) this.#unsubscribe = unsubscribe;
		else unsubscribe();
	}

	/** Refresh now, unless a wake signal did so within WAKE_DEBOUNCE_MS. */
	wake() {
		if (this.mode === 'idle') return;
		const now = Date.now();
		if (now - this.#lastWake < WAKE_DEBOUNCE_MS) return;
		this.#lastWake = now;
		void this.#opts.refresh();
	}

	stop() {
		this.#closeStream();
		clearInterval(this.#timer);
		this.#timer = undefined;
		this.mode = 'idle';
	}

	#poll() {
		this.#closeStream();
		this.mode = 'polling';
		this.#every(POLL_MS);
	}

	#closeStream() {
		clearTimeout(this.#openTimer);
		this.#openTimer = undefined;
		this.#stream = undefined;
		const unsubscribe = this.#unsubscribe;
		this.#unsubscribe = undefined;
		unsubscribe?.();
	}

	#every(ms: number) {
		clearInterval(this.#timer);
		this.#timer = setInterval(() => void this.#opts.refresh(), ms);
	}
}

/**
 * Calls `wake` when the operator comes back to the page: the tab becomes
 * visible, the window gets focus, the network comes back, or the page is
 * restored from the back/forward cache. Returns a function that removes the
 * listeners.
 */
export function wakeOn(win: EventTarget, doc: EventTarget & { visibilityState: string }, wake: () => void): () => void {
	const onVisible = () => {
		if (doc.visibilityState === 'visible') wake();
	};
	const winEvents = ['focus', 'online', 'pageshow'] as const;
	for (const e of winEvents) win.addEventListener(e, wake);
	doc.addEventListener('visibilitychange', onVisible);
	return () => {
		for (const e of winEvents) win.removeEventListener(e, wake);
		doc.removeEventListener('visibilitychange', onVisible);
	};
}
