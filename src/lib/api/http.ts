import type { UlaApi } from './contract.ts';
import { ApiError, NotAvailableError, UnauthorizedError } from './errors.ts';
import type { Capabilities, DaemonEvent, FeatureId, SecretBinding } from './types.ts';

/** Features every Milestone-1 ulad serves even without /api/capabilities. */
export const MILESTONE_1_FEATURES: FeatureId[] = [
	'auth',
	'tasks',
	'approval',
	'rollback',
	'export',
	'brain',
	'vault',
	'prefs',
	'gui_actions',
	'stream_mjpeg',
	'stream_ts'
];

async function request<T>(path: string, init?: RequestInit & { json?: unknown }, feature?: string): Promise<T> {
	const headers = new Headers(init?.headers);
	let body = init?.body;
	if (init?.json !== undefined) {
		headers.set('Content-Type', 'application/json');
		body = JSON.stringify(init.json);
	}
	// Cookie `ula_operator_token` (HttpOnly, SameSite=Strict) carries auth; same-origin only.
	const res = await fetch(path, { ...init, headers, body, credentials: 'same-origin' });

	if (res.status === 401) throw new UnauthorizedError();
	if (feature && (res.status === 404 || res.status === 405 || res.status === 501)) {
		throw new NotAvailableError(feature);
	}
	if (!res.ok) {
		const text = (await res.text()).trim();
		let msg = text;
		try {
			msg = (JSON.parse(text) as { error?: string }).error ?? text;
		} catch {
			/* plain-text http.Error body */
		}
		throw new ApiError(res.status, msg || res.statusText);
	}
	const ct = res.headers.get('Content-Type') ?? '';
	return (ct.includes('application/json') ? res.json() : res.text()) as Promise<T>;
}

const post = <T>(path: string, json: unknown, feature?: string) =>
	request<T>(path, { method: 'POST', json }, feature);

export function createHttpApi(): UlaApi {
	return {
		kind: 'http',

		system: {
			async capabilities(): Promise<Capabilities> {
				try {
					return await request<Capabilities>('/api/capabilities', undefined, 'capabilities');
				} catch (err) {
					if (err instanceof NotAvailableError) {
						return { version: 'mvp-m1 (inferred)', features: MILESTONE_1_FEATURES };
					}
					throw err;
				}
			},
			snapshot: () => request('/api/tasks'),
			subscribe(onEvent, onError, onOpen) {
				const es = new EventSource('/api/events', { withCredentials: true });
				es.onopen = () => onOpen?.();
				es.onmessage = (m) => {
					try {
						onEvent(JSON.parse(m.data) as DaemonEvent);
					} catch (err) {
						onError(err);
					}
				};
				es.onerror = (e) => onError(e);
				return () => es.close();
			}
		},

		auth: {
			status: () => request('/api/auth/status'),
			login: (token) => post('/api/auth/login', { token }),
			logout: () => post('/api/auth/logout', {})
		},

		tasks: {
			detail: (id) => request(`/api/task?id=${encodeURIComponent(id)}`),
			submit: (goal) => post('/api/ask', { goal }),
			approve: (task_id, allow, reason) => post('/api/approve', { task_id, allow, reason }),
			rollback: (task_id) => post('/api/rollback', { task_id }),
			exportUrl: (id) => `/api/export?task_id=${encodeURIComponent(id)}`
		},

		brain: {
			get: () => request('/api/brain'),
			configure: (cfg) => post('/api/brain', cfg),
			quota: () => request('/api/quota', undefined, 'quota_status'),
			startDeviceLogin: (provider) => post('/api/oauth/device', { provider }, 'oauth_device'),
			pollDeviceLogin: (provider) =>
				request(`/api/oauth/device?provider=${encodeURIComponent(provider)}`, undefined, 'oauth_device')
		},

		vault: {
			set: (name, value) => post('/api/secret', { name, value }),
			remove: async (name) => (await post<{ removed: boolean }>('/api/secret/rm', { name })).removed,
			// No feature argument: bind answers 404 for an unknown secret, which must reach the user
			// as that message, not as "feature not available". The UI gates on `vault_bind` instead.
			bind: async (b) => (await post<{ ok: boolean; binding: SecretBinding }>('/api/secret/bind', b)).binding,
			unbind: async (name, target) =>
				(await post<{ removed: number }>('/api/secret/unbind', target ? { name, target } : { name })).removed,
			dlp: () => request('/api/dlp', undefined, 'dlp_status')
		},

		fetch: {
			log: () => request('/api/fetch-log', undefined, 'fetch_log'),
			policy: () => request('/api/fetch-policy', undefined, 'fetch_policy')
		},

		prefs: {
			set: (key, value) => post('/api/pref', { key, value }),
			setApprovalPolicy: (policy) => post('/api/pref', { key: 'approval_policy', value: policy })
		},

		display: {
			mjpegUrl: () => '/stream.mjpeg',
			mpegtsUrl: () => '/stream.ts',
			action: (tool, args) => post('/api/gui', { tool, args })
		},

		helpers: { catalog: () => request('/api/helpers', undefined, 'helpers_inventory') },
		doctor: { run: () => request('/api/doctor', undefined, 'doctor') },
		platform: { get: () => request('/api/platform', undefined, 'platform') },
		recipes: {
			list: () => request('/api/recipes', undefined, 'recipes'),
			downloadUrl: (id, format) => `/api/recipes/download?task_id=${encodeURIComponent(id)}&format=${format}`
		},
		etc: {
			history: () => request('/api/etc-history', undefined, 'etc_history'),
			diff: (hash) => request(`/api/etc-history/diff?hash=${encodeURIComponent(hash)}`, undefined, 'etc_history')
		}
	};
}
