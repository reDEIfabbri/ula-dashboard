import { api, UnauthorizedError, type Capabilities, type DaemonSnapshot, type FeatureId, type HelperCatalog } from '../api/index.ts';
import { LiveSync, wakeOn } from '../domain/live-sync.ts';

export type Connection = 'connecting' | 'online' | 'offline' | 'unauthorized';

/**
 * Single source of truth for daemon state. Uses ulad's event stream when it
 * advertises `events_sse` and polls GET /api/tasks otherwise; see LiveSync for
 * the fallbacks that keep a silent stream from freezing the page.
 */
class DaemonStore {
	snapshot = $state<DaemonSnapshot | null>(null);
	capabilities = $state<Capabilities | null>(null);
	/** ulad's helper table and approval rules; null until loaded, or if this ulad does not serve them. */
	helpers = $state<HelperCatalog | null>(null);
	connection = $state<Connection>('connecting');
	authRequired = $state(false);
	lastUpdated = $state<Date | null>(null);
	error = $state<string | null>(null);

	tasks = $derived(this.snapshot?.tasks ?? []);
	pendingApprovals = $derived(this.tasks.filter((t) => t.pending_approval || t.state === 'awaiting_approval'));
	running = $derived(this.tasks.filter((t) => t.state === 'running' || t.state === 'queued'));
	paused = $derived(this.tasks.filter((t) => t.state === 'paused_quota'));

	#sync: LiveSync | undefined;
	#unwake: (() => void) | undefined;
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
			if (this.connection === 'offline') this.#startSync(false);
		}
	}

	async #connect() {
		this.capabilities = await api.system.capabilities();
		await this.refresh();
		this.#startSync(this.has('events_sse'));
	}

	#startSync(stream: boolean) {
		this.stop();
		this.#sync = new LiveSync({
			refresh: () => this.refresh(),
			apply: (s) => this.#apply(s),
			subscribe: stream ? (onEvent, onError, onOpen) => api.system.subscribe(onEvent, onError, onOpen) : undefined
		});
		this.#sync.start();
		if (typeof window !== 'undefined') this.#unwake = wakeOn(window, document, () => this.#sync?.wake());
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

	/** Loaded once; the next refresh tries again after an error. */
	async #loadHelpers() {
		if (this.helpers || !this.has('helpers_inventory')) return;
		try {
			this.helpers = await api.helpers.catalog();
		} catch {
			/* pages say that the rules are not available */
		}
	}

	async refresh() {
		void this.#loadHelpers();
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
		this.#sync?.stop();
		this.#sync = undefined;
		this.#unwake?.();
		this.#unwake = undefined;
	}
}

export const daemon = new DaemonStore();
