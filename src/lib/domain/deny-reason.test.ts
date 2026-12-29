import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHttpApi } from '../api/http.ts';
import { createMockApi } from '../api/mock/index.ts';
import { approvalKey, denyReasonLength, MAX_DENY_REASON, normalizeDenyReason } from './deny-reason.ts';

describe('denial reason text', () => {
	it('normalizes white space as ulad does', () => {
		expect(normalizeDenyReason('  only\n\n50 MB\t of  quota left ')).toBe('only 50 MB of quota left');
		expect(normalizeDenyReason(' \n\t ')).toBe('');
	});

	it('counts code points after normalizing', () => {
		expect(denyReasonLength('😀'.repeat(MAX_DENY_REASON))).toBe(MAX_DENY_REASON);
		expect(denyReasonLength(`a${' '.repeat(600)}b`)).toBe(3);
	});

	it('gives every request its own key', () => {
		const t = { id: 'task-1', step: 4, pending_command: 'ula-fsck repair /dev/sdb1' };
		expect(approvalKey({ ...t })).toBe(approvalKey(t));
		for (const other of [{ ...t, id: 'task-2' }, { ...t, step: 5 }, { ...t, pending_command: 'ula-fsck repair /dev/sdc1' }]) {
			expect(approvalKey(other)).not.toBe(approvalKey(t));
		}
	});
});

describe('POST /api/approve', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('sends a reason only when there is one', async () => {
		const bodies: string[] = [];
		vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
			bodies.push(String(init.body));
			return new Response('{"ok":true}', { headers: { 'Content-Type': 'application/json' } });
		});
		const { tasks } = createHttpApi();
		await tasks.approve('t', true);
		await tasks.approve('t', false);
		await tasks.approve('t', false, 'use apt');
		expect(bodies.map((b) => JSON.parse(b))).toEqual([
			{ task_id: 't', allow: true },
			{ task_id: 't', allow: false },
			{ task_id: 't', allow: false, reason: 'use apt' }
		]);
	});
});

describe('mock daemon', () => {
	beforeEach(() => void vi.useFakeTimers());
	afterEach(() => void vi.useRealTimers());

	const decide = async (allow: boolean, reason?: string) => {
		const api = createMockApi();
		const result = api.tasks.approve('task-0007', allow, reason).then(() => 'ok', (e: Error) => e.message);
		await vi.advanceTimersByTimeAsync(500);
		const snap = api.system.snapshot();
		await vi.advanceTimersByTimeAsync(500);
		return [await result, (await snap).tasks?.find((t) => t.id === 'task-0007')?.state];
	};

	it('ends the task without a reason and goes on with one', async () => {
		expect(await decide(false)).toEqual(['ok', 'denied']);
		expect(await decide(false, '  \n ')).toEqual(['ok', 'denied']);
		expect(await decide(false, 'use apt')).toEqual(['ok', 'running']);
	});

	it('refuses what ulad refuses and keeps waiting', async () => {
		expect(await decide(false, 'x'.repeat(501))).toEqual(['the reason is too long (at most 500 characters)', 'awaiting_approval']);
		expect(await decide(true, 'yes, but')).toEqual(['a reason can only be given with a denial', 'awaiting_approval']);
	});
});
