import { api, UnauthorizedError, type Capabilities, type DaemonSnapshot, type FeatureId } from '../api/index.ts';

export type Connection = 'connecting' | 'online' | 'offline' | 'unauthorized';

const POLL_MS = 2500;

/**
 * Single source of truth for daemon state. Polls GET /api/tasks today; switches
 * to SSE automatically once ulad advertises `events_sse`.
 */
class DaemonStore {
	snapshot = $state<DaemonSnapshot | null>(null);
	capabilities = $state<Capabilities | null>(null);
	connection = $state<Connection>('connecting');
	authRequired = $state(false);
	lastUpdated = $state<Date | null>(null);
	error = $state<string | null>(null);

	tasks = $derived(this.snapshot?.tasks ?? []);
	pendingApprovals = $derived(this.tasks.filter((t) => t.pending_approval || t.state === 'awaiting_approval'));
	running = $derived(this.tasks.filter((t) => t.state === 'running' || t.state === 'queued'));
	paused = $derived(this.tasks.filter((t) => t.state === 'paused_quota'));

	#timer: ReturnType<typeof setInterval> | undefined;
	#unsubscribe: (() => void) | undefined;
	#started = false;

	has(feature: FeatureId): boolean {
		return this.capabilities?.features.includes(feature) ?? false;
	}

	async start() {
		if (this.#started) return;
		this.#started = true;
		try {
			const auth = await api.auth.status();
			this.authRequired = auth.auth_required;
			if (auth.auth_required && !auth.authenticated) {
				this.connection = 'unauthorized';
				return;
			}
			await this.#connect();
		} catch (err) {
			this.#fail(err);
			this.#schedule();
		}
	}

	async #connect() {
		this.capabilities = await api.system.capabilities();
		await this.refresh();
		if (this.has('events_sse')) {
			this.#unsubscribe = api.system.subscribe(
				(e) => {
					if (e.type === 'snapshot') this.#apply(e.data);
					else void this.refresh();
				},
				() => this.#fallbackToPolling()
			);
		} else {
			this.#schedule();
		}
	}

	#fallbackToPolling() {
		this.#unsubscribe?.();
		this.#unsubscribe = undefined;
		this.#schedule();
	}

	#schedule() {
		clearInterval(this.#timer);
		this.#timer = setInterval(() => void this.refresh(), POLL_MS);
	}

	#apply(s: DaemonSnapshot) {
		this.snapshot = s;
		this.connection = 'online';
		this.lastUpdated = new Date();
		this.error = null;
	}

	#fail(err: unknown) {
		if (err instanceof UnauthorizedError) {
			this.connection = 'unauthorized';
			this.stop();
			this.#started = false;
			return;
		}
		this.connection = 'offline';
		this.error = err instanceof Error ? err.message : String(err);
	}

	async refresh() {
		try {
			this.#apply(await api.system.snapshot());
		} catch (err) {
			this.#fail(err);
		}
	}

	async login(token: string) {
		await api.auth.login(token);
		this.connection = 'connecting';
		this.#started = false;
		await this.start();
	}

	async logout() {
		await api.auth.logout();
		this.stop();
		this.#started = false;
		this.snapshot = null;
		this.connection = 'unauthorized';
	}

	stop() {
		clearInterval(this.#timer);
		this.#unsubscribe?.();
	}
}

export const daemon = new DaemonStore();
