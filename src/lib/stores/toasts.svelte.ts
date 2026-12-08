import type { Tone } from '../domain/task-states.ts';

export interface Toast {
	id: number;
	tone: Tone;
	title: string;
	body?: string;
}

interface Timer {
	handle?: ReturnType<typeof setTimeout>;
	remaining: number;
	startedAt: number;
}

class ToastStore {
	items = $state<Toast[]>([]);
	#id = 0;
	#timers = new Map<number, Timer>();
	#held = false;

	push(tone: Tone, title: string, body?: string, ttl = 6000) {
		const id = ++this.#id;
		this.items.push({ id, tone, title, body });
		const timer: Timer = { remaining: ttl, startedAt: Date.now() };
		this.#timers.set(id, timer);
		if (!this.#held) this.#arm(id, timer);
	}

	dismiss(id: number) {
		const t = this.#timers.get(id);
		if (t?.handle) clearTimeout(t.handle);
		this.#timers.delete(id);
		this.items = this.items.filter((x) => x.id !== id);
	}

	/**
	 * Pause auto-dismiss while the pointer or keyboard focus is on the toast stack
	 * (WCAG 2.2.1 Timing Adjustable), resume with the remaining time afterwards.
	 */
	hold() {
		if (this.#held) return;
		this.#held = true;
		const now = Date.now();
		for (const t of this.#timers.values()) {
			if (t.handle) clearTimeout(t.handle);
			t.handle = undefined;
			t.remaining = Math.max(1500, t.remaining - (now - t.startedAt));
		}
	}

	release() {
		if (!this.#held) return;
		this.#held = false;
		for (const [id, t] of this.#timers) this.#arm(id, t);
	}

	#arm(id: number, t: Timer) {
		t.startedAt = Date.now();
		t.handle = setTimeout(() => this.dismiss(id), t.remaining);
	}

	/** Wrap an action: shows success/error toasts and returns the result (or undefined). */
	async run<T>(label: string, fn: () => Promise<T>, success?: string): Promise<T | undefined> {
		try {
			const r = await fn();
			if (success) this.push('success', success);
			return r;
		} catch (err) {
			this.push('danger', `${label} failed`, err instanceof Error ? err.message : String(err), 10000);
			return undefined;
		}
	}
}

export const toasts = new ToastStore();
