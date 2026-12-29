import type {
	ApprovalPolicy,
	AuditEntry,
	AuthStatus,
	BrainConfig,
	Capabilities,
	DaemonEvent,
	DaemonSnapshot,
	DeviceCodeFlow,
	DlpStatus,
	DoctorReport,
	EtcCommit,
	FetchLogEntry,
	FetchPolicy,
	GuiActionResult,
	GuiTool,
	HelperStatus,
	PlatformInfo,
	SecretBinding,
	QuotaStatus,
	Recipe,
	TaskDetail,
	TaskSnapshot
} from './types.ts';

/**
 * The single seam between UI and daemon. Every module talks to ulad only through
 * one of these slices, so a slice can be swapped (HTTP ↔ mock ↔ future WebSocket)
 * without touching components.
 *
 * Slices marked (proposed) throw NotAvailableError against a ulad that lacks the
 * endpoint; modules check `capabilities` before calling them.
 */
export interface UlaApi {
	readonly kind: 'http' | 'mock';

	system: {
		capabilities(): Promise<Capabilities>;
		snapshot(): Promise<DaemonSnapshot>;
		/**
		 * GET /api/events (feature `events_sse`). `onOpen` runs once the stream is
		 * connected; `onError` on any failure, after which the caller closes it.
		 * Returns an unsubscribe fn.
		 */
		subscribe(onEvent: (e: DaemonEvent) => void, onError: (err: unknown) => void, onOpen?: () => void): () => void;
	};

	auth: {
		status(): Promise<AuthStatus>;
		login(token: string): Promise<void>;
		logout(): Promise<void>;
	};

	tasks: {
		detail(id: string): Promise<TaskDetail>;
		submit(goal: string): Promise<TaskSnapshot>;
		/** `reason` only with a denial, if ulad has `deny_reason`: the task then goes on instead of ending. */
		approve(id: string, allow: boolean, reason?: string): Promise<void>;
		rollback(id: string): Promise<TaskSnapshot>;
		exportUrl(id: string): string;
	};

	brain: {
		get(): Promise<BrainConfig>;
		configure(cfg: Partial<BrainConfig> & Pick<BrainConfig, 'backend'>): Promise<BrainConfig>;
		/** (proposed) */
		quota(): Promise<QuotaStatus>;
		/** (proposed) RFC 8628 */
		startDeviceLogin(provider: string): Promise<DeviceCodeFlow>;
		pollDeviceLogin(provider: string): Promise<DeviceCodeFlow>;
	};

	vault: {
		set(name: string, value: string): Promise<void>;
		remove(name: string): Promise<boolean>;
		/** POST /api/secret/bind (feature vault_bind). 404: no such secret; 400: invalid field. */
		bind(binding: SecretBinding): Promise<SecretBinding>;
		/** POST /api/secret/unbind; without target, every binding of `name` goes. Returns how many. */
		unbind(name: string, target?: string): Promise<number>;
		/** (proposed) */
		dlp(): Promise<DlpStatus>;
	};

	/** ula-fetch downloads and the [fetch] policy. Not in the SSE snapshot: fetch on demand. */
	fetch: {
		/** GET /api/fetch-log (feature fetch_log): newest first, at most 500. */
		log(): Promise<FetchLogEntry[]>;
		/** GET /api/fetch-policy (feature fetch_policy): read-only, set in /etc/ula/config.toml. */
		policy(): Promise<FetchPolicy>;
	};

	prefs: {
		set(key: string, value: string): Promise<Record<string, string>>;
		setApprovalPolicy(policy: ApprovalPolicy): Promise<Record<string, string>>;
	};

	display: {
		mjpegUrl(): string;
		mpegtsUrl(): string;
		action(tool: GuiTool, args: string[]): Promise<GuiActionResult>;
	};

	/** (proposed) helper inventory + confinement status */
	helpers: {
		list(): Promise<HelperStatus[]>;
	};

	/** (proposed) M5 */
	doctor: {
		run(): Promise<DoctorReport>;
	};

	/** (proposed) M4 */
	platform: {
		get(): Promise<PlatformInfo>;
	};

	/** (proposed) fleet cloning */
	recipes: {
		list(): Promise<Recipe[]>;
		downloadUrl(taskId: string, format: 'sh' | 'ps1'): string;
	};

	/** (proposed) /etc git history from ula-etc-snapshot */
	etc: {
		history(): Promise<EtcCommit[]>;
		diff(hash: string): Promise<string>;
	};
}

export type { AuditEntry };
