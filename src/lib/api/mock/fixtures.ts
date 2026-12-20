import type {
	AuditEntry,
	BrainConfig,
	DlpStatus,
	DoctorReport,
	EtcCommit,
	FetchLogEntry,
	FetchPolicy,
	HelperStatus,
	PlatformInfo,
	QuotaStatus,
	Recipe,
	SecretBinding,
	TaskSnapshot
} from '../types.ts';
import { HELPERS } from '../../domain/helpers.ts';
import { ETC_PATCH_DIFF_PENDING, FW_INSTALL_PENDING, PKG_LOCAL_PENDING, SHA_FW } from './inspect-fixtures.ts';

const now = Date.now();
const ago = (min: number) => new Date(now - min * 60_000).toISOString();
const ahead = (min: number) => new Date(now + min * 60_000).toISOString();

export const fixtureTasks: TaskSnapshot[] = [
	{
		id: 'task-0010',
		goal: 'Switch MyWorkshopNet from the old ad-hoc setup to WPA2 using {{ULA_SECRET:wifi_psk}}',
		state: 'awaiting_approval',
		backend: 'http_api',
		step: 3,
		last_tool: 'ula-etc-patch',
		pending_approval: true,
		pending_command: ETC_PATCH_DIFF_PENDING,
		pending_tool: 'ula-etc-patch',
		approval_reason: 'policy',
		artifact_dir: '/var/lib/ula/tasks/task-0010'
	},
	{
		id: 'task-0009',
		goal: 'Get the Acme USB Wi-Fi stick working; the vendor only ships a DKMS .deb',
		state: 'awaiting_approval',
		backend: 'http_api',
		step: 4,
		last_tool: 'ula-pkg-local',
		pending_approval: true,
		pending_command: PKG_LOCAL_PENDING,
		pending_tool: 'ula-pkg-local',
		approval_reason: 'always',
		artifact_dir: '/var/lib/ula/tasks/task-0009'
	},
	{
		id: 'task-0008',
		goal: 'Intel AX200 Wi-Fi: install the missing iwlwifi firmware',
		state: 'awaiting_approval',
		backend: 'cli_bridge',
		step: 5,
		last_tool: 'ula-fw-install',
		pending_approval: true,
		pending_command: FW_INSTALL_PENDING,
		pending_tool: 'ula-fw-install',
		approval_reason: 'always',
		artifact_dir: '/var/lib/ula/tasks/task-0008'
	},
	{
		id: 'task-0007',
		goal: 'Install pipewire-jack and realtime-privileges, then tune qjackctl on :99',
		state: 'awaiting_approval',
		backend: 'cli_bridge',
		step: 6,
		last_tool: 'ula-pkg-install',
		pending_approval: true,
		pending_command: 'ula-pkg-install --dry-run-checked pipewire-jack realtime-privileges',
		pending_tool: 'ula-pkg-install',
		approval_reason: 'policy',
		artifact_dir: '/var/lib/ula/tasks/task-0007'
	},
	{
		id: 'task-0006',
		goal: 'Overnight lab setup: firmware, audio stack, WireGuard client (fleet master)',
		state: 'paused_quota',
		backend: 'cli_bridge',
		step: 23,
		last_tool: 'ula-journal',
		summary: 'PAUSED — Quota reset at 04:15',
		pending_approval: false,
		paused_until: ahead(94),
		artifact_dir: '/var/lib/ula/tasks/task-0006'
	},
	{
		id: 'task-0005',
		goal: 'Bluetooth works on my Intel AX200 but Wi-Fi does not. Connect to MyWorkshopNet using {{ULA_SECRET:wifi_psk}} and persist across reboot.',
		state: 'running',
		backend: 'http_api',
		step: 9,
		last_tool: 'ula-net-ctl',
		pending_approval: false,
		artifact_dir: '/var/lib/ula/tasks/task-0005'
	},
	{
		id: 'task-0004',
		goal: 'Generate WireGuard wg0 keypair and TLS cert for lab.internal; wire nginx',
		state: 'done',
		backend: 'http_api',
		step: 14,
		last_tool: 'ula-svc',
		summary: 'wg0 up (pubkey 3Jx…Q=), nginx serving TLS with SHA-256 fingerprint AB:12:…:9F',
		pending_approval: false,
		can_rollback: true,
		artifact_dir: '/var/lib/ula/tasks/task-0004'
	},
	{
		id: 'task-0003',
		goal: 'Network & Socket Audit: inspect interfaces, listening sockets, and lock firewall',
		state: 'done',
		backend: 'local_lan',
		step: 8,
		last_tool: 'ula-fw-diag',
		summary: '3 listening sockets mapped to units; no unexpected exposure.',
		pending_approval: false,
		artifact_dir: '/var/lib/ula/tasks/task-0003'
	},
	{
		id: 'task-0002',
		goal: 'install package pulseaudio-equalizer-legacy',
		state: 'denied',
		backend: 'demo',
		step: 3,
		last_tool: 'ula-pkg-install',
		summary: 'Operator denied Tier C package install.',
		pending_approval: false,
		artifact_dir: '/var/lib/ula/tasks/task-0002'
	},
	{
		id: 'task-0001',
		goal: 'patch wifi config using secret',
		state: 'rolled_back',
		backend: 'demo',
		step: 5,
		last_tool: 'ula-etc-patch',
		summary: '/etc restored to snapshot 9c41e2a',
		pending_approval: false,
		artifact_dir: '/var/lib/ula/tasks/task-0001'
	}
];

export function fixtureSteps(taskId: string, upTo: number): AuditEntry[] {
	const script: [string, string[], number, string][] = [
		['ula-hw-probe', ['--pci', '--usb'], 0, 'PCI 8086:2723 drv=none; USB 8086:0029 btusb'],
		['ula-dmesg', ['--grep', 'iwlwifi', '--tail', '40'], 0, 'iwlwifi: no suitable firmware found (cc-a0-77)'],
		['ula-doc', ['--man', 'iwlwifi', '--section', 'FIRMWARE'], 0, '30-line excerpt via doc-proxy.sock'],
		['ula-pci-diag', ['--aspm', '04:00.0'], 0, 'ASPM L1 enabled; known AX200 instability on DDR3 boards'],
		['ula-fw-install', ['--sha256', 'e3b0…', 'iwlwifi-cc-a0-77.ucode'], 0, 'firmware staged, initramfs rebuilt'],
		['ula-etc-snapshot', ['--pre', taskId], 0, 'snapshot 4f2a9d1'],
		['ula-etc-patch', ['/etc/NetworkManager/system-connections/MyWorkshopNet.nmconnection'], 0, 'psk={{ULA_SECRET:wifi_psk}} injected (0600)'],
		['ula-svc', ['restart', 'NetworkManager'], 0, 'active (running)'],
		['ula-net-ctl', ['wifi-connect', 'MyWorkshopNet'], 0, 'wlan0 associated, 192.168.40.23/24'],
		['ula-net-diag', ['--icmp', '1.1.1.1'], 0, '4/4 replies, 11.2 ms avg']
	];
	return script.slice(0, Math.max(1, upTo)).map(([tool, args, rc, summary], i) => ({
		ts: ago(30 - i * 2),
		task_id: taskId,
		step: i + 1,
		event: 'tool_exec',
		tool,
		args,
		exit_code: rc,
		duration_ms: 120 + ((i * 377) % 1900),
		summary,
		log_file: `step-${i + 1}.log`
	}));
}

export const fixtureFacts: Record<string, string> = {
	HW: 'CPU=i5-3470 RAM=16G(DDR3) PCI=[8086:2723(drv=none)] USB=[8086:0029(BT,drv=btusb)]',
	OS: 'Kali 2026.4 KERN=7.0.0-kali1 INIT=systemd PKG=apt',
	DISPLAY: ':99 1280x720x16 i3wm',
	SECRETS: 'wifi_psk,db_admin_pass,openrouter_api_key',
	PREF: 'approval_policy=tier_c_all',
	FSMAP: '/etc/NetworkManager /etc/pipewire /etc/wireguard /srv/www'
};

/**
 * Newest first, as ulad sends it. The firmware entry matches FW_INSTALL_PENDING's PROVENANCE;
 * the Acme .deb from PKG_LOCAL_PENDING is deliberately absent (it was not downloaded by ula-fetch).
 */
export const fixtureFetchLog: FetchLogEntry[] = [
	{ sha256: SHA_FW, url: 'https://git.kernel.org/pub/scm/linux/kernel/git/firmware/linux-firmware.git/plain/iwlwifi-cc-a0-77.ucode', time: '2026-12-19T09:41:07Z', task: 'task-0008' },
	{ sha256: '5e0a91c7d24b8f36a1e09c5d7b2f48e13a6c90d5f7b21e84c3a69d05e7f1b2a4', url: 'https://github.com/wireguard/wireguard-tools/releases/download/v1.0.20250521/wireguard-tools-1.0.20250521.tar.xz', time: '2026-12-19T06:12:44Z', task: 'task-0006' },
	{ sha256: 'a2d47f0e9c13b85e6d2a70f4c91b3e58d06a7c2f4e18b95d3c7a60e2f9b14d83', url: 'https://deb.debian.org/debian/pool/main/p/pipewire/pipewire-jack_1.4.2-1_amd64.deb', time: '2026-12-18T21:03:19Z', task: 'task-0007' },
	{ sha256: 'f81c06b3e7a94d25c0e8b17f3a62d94e5b07c1a8f3d26e90b4c75a18e2d03f6b', url: 'https://downloadmirror.intel.com/30196/eng/ax200-bt-firmware.zip', time: '2026-12-02T14:27:55Z' }
];

export const fixtureFetchPolicy: FetchPolicy = {
	mode: 'sources',
	allowed_hosts: ['github.com', 'objects.githubusercontent.com', 'git.kernel.org', '*.intel.com'],
	allowed_ports: [80, 443],
	allow_plain_http: true,
	max_bytes: 536870912,
	package_proxy: true,
	source_hosts: ['deb.debian.org', 'security.debian.org', 'http.kali.org']
};

/** wifi_psk is bound; the others are not, so the "unbound" warning shows. */
export const fixtureBindings: SecretBinding[] = [
	{ name: 'wifi_psk', target: 'NetworkManager/system-connections/MyWorkshopNet.nmconnection', ssid: 'MyWorkshopNet' }
];

export const fixtureBrain: BrainConfig = {
	backend: 'http_api',
	provider: 'openrouter',
	base_url: 'https://openrouter.ai/api/v1',
	model: 'anthropic/claude-3.7-sonnet',
	has_api_key: true,
	provider_keys: { gemini: true, openai: false, openrouter: true, local_lan: false },
	strict_local_llm: false
};

export const fixtureHelpers: HelperStatus[] = HELPERS.map((h, i) => ({
	name: h.name,
	installed: h.status === 'implemented',
	version: h.status === 'implemented' ? '0.2.0' : undefined,
	privilege: h.privilege,
	landlock: h.tier !== 'core' && h.tier !== 'C',
	seccomp: h.tier !== 'core',
	last_invoked: h.status === 'implemented' ? ago((i * 37) % 600) : undefined,
	invocations_24h: h.status === 'implemented' ? (i * 13) % 40 : 0,
	last_exit_code: h.status === 'implemented' ? (i % 11 === 0 ? 3 : 0) : undefined
}));

export const fixtureQuota: QuotaStatus = {
	chain: [
		{ backend: 'cli_bridge', provider: 'claude', model: 'claude (Max)', state: 'exhausted', window: '5h rolling', used: 225, limit: 225, resets_at: ahead(94) },
		{ backend: 'http_api', provider: 'openrouter', model: 'anthropic/claude-3.7-sonnet', state: 'active', used: 41, limit: 200 },
		{ backend: 'local_lan', provider: 'local_lan', model: 'qwen2.5-coder:7b', state: 'standby' },
		{ backend: 'demo', state: 'standby' }
	],
	paused_tasks: ['task-0006']
};

export const fixtureDoctor: DoctorReport = {
	generated_at: ago(3),
	summary: { pass: 17, warn: 2, fail: 1, skip: 1 },
	sections: [
		{
			id: 'users',
			title: 'Users, groups & sockets',
			checks: [
				{ id: 'uid-ulad', title: 'UID ulad exists, GID ula-net', status: 'pass' },
				{ id: 'uid-ula', title: 'UID ula exists, no login shell', status: 'pass' },
				{ id: 'op-sock', title: '/run/ula/operator.sock 0660 ulad:ula-operator', status: 'pass' },
				{ id: 'peercred', title: 'SO_PEERCRED verification on worker.sock', status: 'pass' }
			]
		},
		{
			id: 'display',
			title: 'Virtual display :99',
			checks: [
				{ id: 'xvfb', title: 'Xvfb :99 running', status: 'pass' },
				{ id: 'i3', title: 'i3wm IPC socket reachable', status: 'pass' },
				{ id: 'vnc', title: 'x11vnc bound to 127.0.0.1:5900', status: 'warn', detail: 'x11vnc not running', fix: 'systemctl restart ula-worker' },
				{ id: 'ffmpeg', title: 'ffmpeg x11grab available', status: 'pass' }
			]
		},
		{
			id: 'privilege',
			title: 'Privilege boundaries',
			checks: [
				{ id: 'tierc-broker', title: 'Tier C broker running, accepts UID ulad only', status: 'pass' },
				{ id: 'polkit', title: '90-ula.rules polkit loaded', status: 'pass' },
				{ id: 'udev', title: '90-ula.rules udev applied', status: 'pass' },
				{ id: 'setcap', title: 'Tier B setcap bits on /usr/local/libexec/ula/*', status: 'fail', detail: 'ula-net-ctl missing cap_net_admin+ep', fix: 'sudo sh scripts/install.sh' },
				{ id: 'landlock', title: 'Landlock available (privileged helpers fail closed)', status: 'pass', detail: 'ABI 6' },
				{ id: 'seccomp', title: 'seccomp-bpf available', status: 'pass' }
			]
		},
		{
			id: 'network',
			title: 'Egress confinement',
			checks: [
				{ id: 'nft', title: 'Egress ruleset loaded incl. ICMP rules', status: 'pass' },
				{ id: 'egress-test', title: 'Worker cannot open AF_INET socket', status: 'pass' },
				{ id: 'doc-proxy', title: 'doc-proxy.sock whitelist active', status: 'pass' },
				{ id: 'pf', title: 'pf anchor (BSD only)', status: 'skip' }
			]
		},
		{
			id: 'units',
			title: 'Services',
			checks: [
				{ id: 'ulad', title: 'ulad.service active', status: 'pass' },
				{ id: 'worker', title: 'ula-worker.service active', status: 'pass' },
				{ id: 'vault', title: 'secrets.vault 0600 ulad', status: 'warn', detail: 'vault has 0 OAuth refresh tokens' }
			]
		}
	]
};

export const fixturePlatform: PlatformInfo = {
	os: 'linux',
	distro: 'Kali GNU/Linux Rolling',
	kernel: '7.0.0-kali1-amd64',
	arch: 'amd64',
	privilege_backend: 'tierc-broker',
	display_backend: 'xvfb_i3',
	package_backend: 'apt',
	firewall_backend: 'nftables',
	sandbox: ['landlock', 'seccomp-bpf', 'no_new_privs'],
	init_system: 'systemd'
};

export const fixtureRecipes: Recipe[] = [
	{ task_id: 'task-0004', title: 'WireGuard wg0 + nginx TLS (lab.internal)', created_at: ago(180), format: 'sh', steps: 11, secret_handles: ['db_admin_pass'], target_platforms: ['debian', 'arch'] },
	{ task_id: 'task-0003', title: 'Network & socket audit (read-only)', created_at: ago(400), format: 'sh', steps: 0, secret_handles: [], target_platforms: ['linux'] },
	{ task_id: 'task-0006', title: 'Lab fleet master (partial — paused)', created_at: ago(60), format: 'ps1', steps: 17, secret_handles: ['wifi_psk'], target_platforms: ['windows'] }
];

export const fixtureDlp: DlpStatus = {
	needles: 3,
	last_reload: ago(220),
	redactions_24h: 14,
	layers: [
		{ id: 'L1', title: 'Opaque handles', active: true, detail: '{{ULA_SECRET:<name>}} only — values never leave the vault' },
		{ id: 'L2', title: 'Kernel isolation', active: true, detail: 'UID ula cannot read vault, ulad memory, or ~/.ssh' },
		{ id: 'L3', title: 'Aho-Corasick scrubber', active: true, detail: 'All tool output, logs, UI payloads scrubbed in ulad' },
		{ id: 'L4', title: 'Blind injection', active: true, detail: 'ula-etc-patch writes secrets in-memory into 0600 files' },
		{ id: 'L5', title: 'Egress lock', active: true, detail: 'nftables drops every protocol from UID ula (TCP, UDP, ICMP except TTL 1, raw IP); link-layer frames only ARP, LLDP and DHCPDISCOVER' }
	]
};

export const fixtureEtc: EtcCommit[] = [
	{ hash: 'a71c3e0', ts: ago(170), task_id: 'task-0004', kind: 'post', files: ['/etc/wireguard/wg0.conf', '/etc/nginx/sites-enabled/lab'], message: 'post: task-0004 wg0 + nginx' },
	{ hash: '5d02b9f', ts: ago(190), task_id: 'task-0004', kind: 'pre', files: [], message: 'pre: task-0004' },
	{ hash: '9c41e2a', ts: ago(900), task_id: 'task-0001', kind: 'rollback', files: ['/etc/NetworkManager/system-connections/lab.nmconnection'], message: 'rollback: task-0001' }
];
