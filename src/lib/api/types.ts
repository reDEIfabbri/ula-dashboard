/**
 * Wire contracts between the dashboard and `ulad`.
 *
 * Section 1 mirrors Go structs that exist today (internal/webui/webui.go,
 * internal/replay/replay.go). Keep field names byte-identical to the `json:"..."`
 * tags. Section 2 contains *proposed* contracts for spec'd-but-unbuilt features;
 * each one is documented in docs/API_CONTRACT.md so the Go side can implement it.
 */

// ───────────────────────── 1. Implemented (MVP Milestone 1) ─────────────────────────

/** Every value of TaskSnapshot.state ever written by cmd/ulad. */
export type TaskState =
	| 'queued'
	| 'running'
	| 'awaiting_approval'
	| 'paused_quota'
	| 'done'
	| 'failed'
	| 'denied'
	| 'rolled_back'
	| 'interrupted';

/** webui.TaskSnapshot */
export interface TaskSnapshot {
	id: string;
	goal: string;
	state: TaskState | (string & {});
	backend: string;
	step: number;
	last_tool?: string;
	summary?: string;
	pending_approval: boolean;
	pending_command?: string;
	/** The helper waiting for approval, e.g. "ula-pkg-local" (ulad ≥ 3e678f7). */
	pending_tool?: string;
	/** Why it waits (ulad ≥ 3e678f7). */
	approval_reason?: ApprovalReason;
	paused_until?: string;
	can_rollback?: boolean;
	artifact_dir: string;
}

/** replay.AuditEntry (one line of audit.jsonl) */
export interface AuditEntry {
	ts: string;
	task_id: string;
	step: number;
	event: string;
	tool?: string;
	args?: string[];
	exit_code: number;
	duration_ms?: number;
	summary?: string;
	snapshot_hash?: string;
	log_file?: string;
}

/** webui.TaskDetail */
export interface TaskDetail {
	task: TaskSnapshot;
	steps: AuditEntry[] | null;
	session_log: string;
	reproduce_sh: string;
	panel_events?: string;
}

export type BrainBackend = 'demo' | 'http_api' | 'local_lan' | 'cli_bridge' | 'oauth_device' | (string & {});
export type BrainProvider = 'gemini' | 'openai' | 'openrouter' | 'local_lan' | (string & {});

/** webui.BrainConfig — api_key is write-only and never present in GET responses. */
export interface BrainConfig {
	backend: BrainBackend;
	provider?: BrainProvider;
	base_url?: string;
	model?: string;
	api_key?: string;
	has_api_key: boolean;
	provider_keys?: Record<string, boolean>;
	cli_binary?: string;
	cli_args?: string[];
	strict_local_llm: boolean;
}

/**
 * dlp.Binding: lets ula-etc-patch write secret `name` only into an /etc file matching `target`
 * and only in a Wi-Fi profile for exactly `ssid`. No values. (ulad ≥ 23da445)
 */
export interface SecretBinding {
	name: string;
	/** Path or glob relative to /etc (ulad strips a leading "/etc/"). */
	target: string;
	ssid: string;
	/** EAP server domain the profile must pin (enterprise Wi-Fi). */
	domain?: string;
}

/** GET /api/tasks — the polling snapshot that drives most of the UI. */
export interface DaemonSnapshot {
	tasks: TaskSnapshot[] | null;
	facts: Record<string, string>;
	secret_names: string[] | null;
	/** Always an array when ulad has `vault_bind`; missing from older builds. */
	secret_bindings?: SecretBinding[];
	/**
	 * ulad ≥ a569c60: the stored secrets ulad uses itself (provider API keys, `*_oauth_access_token`,
	 * `*_oauth_refresh_token`), sorted. Also listed in `secret_names`. Binding one is refused (400).
	 * Missing from older builds.
	 */
	internal_secret_names?: string[];
	prefs: Record<string, string>;
	brain: BrainConfig;
	active_viewers: number;
}

export interface AuthStatus {
	auth_required: boolean;
	authenticated: boolean;
}

export type ApprovalPolicy = 'tier_c_pkg' | 'tier_c_all' | 'auto';

/** webui.FetchLogEntry — one ula-fetch download (GET /api/fetch-log, ulad ≥ 4a7b019). */
export interface FetchLogEntry {
	sha256: string;
	/** Scrubbed by ulad. */
	url: string;
	/** RFC 3339 UTC. */
	time: string;
	/** Task that ran ula-fetch; missing for downloads recorded before ulad kept task ids. */
	task?: string;
}

export type FetchMode = 'off' | 'allowlist' | 'sources' | 'any';

/**
 * webui.FetchPolicyView — the read-only [fetch] policy (GET /api/fetch-policy, ulad ≥ 4a7b019).
 * ulad always sends the lists as arrays; `null` is tolerated defensively (see normalizePolicy).
 */
export interface FetchPolicy {
	mode: FetchMode | (string & {});
	allowed_hosts: string[] | null;
	allowed_ports: number[] | null;
	allow_plain_http: boolean;
	max_bytes: number;
	/** apt/pacman started by ULA go through ulad's proxy. */
	package_proxy: boolean;
	/** Mirror hosts from the apt/pacman sources; filled only in mode "sources". */
	source_hosts: string[] | null;
	/** Mode "any": ula-fetch waits for the operator before it contacts a host outside allowed_hosts. Missing in ulad before 30a9ed1. */
	ask_unlisted?: boolean;
}

/**
 * TaskSnapshot.approval_reason: "always" (asks under every approval_policy: installing
 * packages or firmware, kernel modules, file system repairs), "policy" (the current approval_policy) or "requested" (the AI asked).
 */
export type ApprovalReason = 'always' | 'policy' | 'requested' | (string & {});

export type GuiTool = 'ula-see' | 'ula-gui';

export interface GuiActionResult {
	tool: GuiTool;
	args: string[];
	exit_code: number;
	output: string;
}

// ───────────────────────── 2. Proposed (spec'd, not yet in ulad) ─────────────────────────

/**
 * Feature flags advertised by GET /api/capabilities (proposed).
 * When the endpoint is missing, the client infers the Milestone-1 set.
 */
export type FeatureId =
	| 'auth'
	| 'tasks'
	| 'approval'
	| 'rollback'
	| 'export'
	| 'brain'
	| 'vault'
	| 'prefs'
	| 'gui_actions'
	| 'vault_bind' // /api/secret/bind|unbind + DaemonSnapshot.secret_bindings (implemented, 23da445)
	| 'fetch_log' // GET /api/fetch-log (implemented, 4a7b019)
	| 'fetch_policy' // GET /api/fetch-policy (implemented, 4a7b019)
	| 'deny_reason' // `reason` in POST /api/approve (implemented, 940bdc7)
	| 'stream_mjpeg'
	| 'stream_ts'
	| 'events_sse' // push updates instead of 2.5s polling
	| 'helpers_inventory' // helper table and approval rules
	| 'quota_status' // rolling-window quota detail + failover chain
	| 'oauth_device' // RFC 8628 from the browser
	| 'doctor' // M5: `ula doctor` report
	| 'platform' // M4: PAL backends (Linux/FreeBSD/OpenBSD/…)
	| 'fact_cache' // 3-tier KV fact cache files
	| 'recipes' // fleet cloning: reproduce.sh/.ps1 library
	| 'dlp_status' // Aho-Corasick automaton stats, last SIGHUP reload
	| 'etc_history'; // ula-etc-snapshot git log + diffs

export interface Capabilities {
	version: string;
	platform?: string;
	features: FeatureId[];
}

/** `ulad`: run by the daemon itself. `core` is only used by the dashboard, for ULA's own binaries. */
export type HelperTier = 'core' | 'ulad' | 'A' | 'B' | 'C';

/** GET /api/helpers (ulad ≥ f309756) — helpers.Catalog: ulad's own table, with the rules worked out. */
export interface HelperCatalog {
	/** In the order to show them. */
	helpers: HelperEntry[];
	approval: HelperApprovals;
}

export interface HelperEntry {
	name: string;
	tier: HelperTier;
	area: string;
	title: string;
	privilege: string;
	/** reproduce.sh repeats its changes. */
	replay: boolean;
	/** Missing: not known. */
	installed?: boolean;
}

/** What waits for the operator: `helper`, `helper action` or `helper --flag`. */
export interface HelperApprovals {
	/** Under every policy. */
	always: string[];
	/** What each approval_policy adds to `always`. */
	policies: Record<ApprovalPolicy, string[]>;
	/** Exceptions: no policy asks for these. */
	never: string[];
}

export type CheckStatus = 'pass' | 'warn' | 'fail' | 'skip';

/** GET /api/doctor (proposed, Milestone 5) — mirrors `ula doctor --json`. */
export interface DoctorReport {
	generated_at: string;
	summary: Record<CheckStatus, number>;
	sections: {
		id: string;
		title: string;
		checks: { id: string; title: string; status: CheckStatus; detail?: string; fix?: string }[];
	}[];
}

/** GET /api/platform (proposed, Milestone 4) — Platform Abstraction Layer. */
export interface PlatformInfo {
	os: 'linux' | 'freebsd' | 'openbsd' | 'darwin' | 'windows' | (string & {});
	distro?: string;
	kernel?: string;
	arch: string;
	privilege_backend: string; // tierc-broker | ulad-svc (BSD Tier B may also use doas)
	display_backend: string; // xvfb_i3 | xquartz | aqua | rdp_session | console_locked
	package_backend: string; // pacman | apt | pkg | pkg_add | winget
	firewall_backend: string; // nftables | pf | wfp
	sandbox: string[]; // landlock, seccomp, capsicum, pledge+unveil
	init_system: string; // systemd | rc.d | launchd | scm
}

/** GET /api/quota (proposed). */
export interface QuotaStatus {
	chain: {
		backend: BrainBackend;
		provider?: string;
		model?: string;
		state: 'active' | 'standby' | 'exhausted' | 'unavailable';
		window?: string; // e.g. "5h rolling"
		used?: number;
		limit?: number;
		resets_at?: string;
	}[];
	paused_tasks: string[];
}

/** POST /api/oauth/device (proposed) — RFC 8628 device authorization response. */
export interface DeviceCodeFlow {
	provider: string;
	user_code: string;
	verification_uri: string;
	expires_at: string;
	interval_s: number;
	state: 'pending' | 'approved' | 'denied' | 'expired';
}

/** GET /api/recipes (proposed) — exported reproduce scripts for fleet cloning. */
export interface Recipe {
	task_id: string;
	title: string;
	created_at: string;
	format: 'sh' | 'ps1';
	steps: number;
	secret_handles: string[];
	target_platforms: string[];
}

/** GET /api/dlp (proposed). */
export interface DlpStatus {
	needles: number;
	last_reload: string;
	layers: { id: string; title: string; active: boolean; detail: string }[];
	redactions_24h: number;
}

/** GET /api/etc-history (proposed) — ula-etc-snapshot commits. */
export interface EtcCommit {
	hash: string;
	ts: string;
	task_id?: string;
	kind: 'pre' | 'post' | 'rollback' | 'manual';
	files: string[];
	message: string;
}

/** SSE /api/events (proposed) — push replacement for polling. */
export type DaemonEvent =
	| { type: 'snapshot'; data: DaemonSnapshot }
	| { type: 'task'; data: TaskSnapshot }
	| { type: 'audit'; data: AuditEntry }
	| { type: 'quota'; data: QuotaStatus };
