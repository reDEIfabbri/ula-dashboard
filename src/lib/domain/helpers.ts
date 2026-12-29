import type { HelperTier } from '../api/types.ts';
import type { MilestoneId } from './roadmap.ts';

export type HelperDomain =
	| 'core'
	| 'perception' // Tier A: see/gui/launch/doc/slice/fs/hw-probe
	| 'B1' | 'B2' | 'B3' | 'B4' | 'B5' | 'B6'
	| 'C';

export const DOMAIN_LABELS: Record<HelperDomain, string> = {
	core: 'Core binaries',
	perception: 'Tier A — unprivileged workspace & :99 perception',
	B1: 'B1 — Kernel ring buffer, crash/ECC, IRQ & process locks',
	B2: 'B2 — Service lifecycle & filtered logs',
	B3: 'B3 — Board, ACPI, PCIe, USB, GPU & power',
	B4: 'B4 — Networking, sockets, firewall & Bluetooth',
	B5: 'B5 — Storage SMART & superblocks',
	B6: 'B6 — Input, sound/camera metadata, real-time audio & RTC clock',
	C: 'Tier C — narrow single-purpose root helpers'
};

export interface HelperSpec {
	name: string;
	tier: HelperTier;
	domain: HelperDomain;
	title: string;
	/** Linux privilege grant per plans/specs */
	privilege: string;
	status: 'implemented' | 'planned';
	milestone: MilestoneId;
	/** Emits idempotent commands into reproduce.sh */
	mutating?: boolean;
	/**
	 * ulad pauses for the operator under every approval_policy, including "auto"
	 * (`alwaysApprove` and `isRepoInstall` in cmd/ulad/main.go, checked at f583ae6).
	 */
	alwaysApprove?: boolean;
	/** The only subcommand `alwaysApprove` is about, e.g. `install`; undefined: all but the read-only ones. */
	alwaysFor?: string;
	spec: string;
}

const h = (
	name: string, tier: HelperTier, domain: HelperDomain, title: string, privilege: string,
	status: HelperSpec['status'], milestone: MilestoneId, mutating = false, always: boolean | string = false
): HelperSpec => {
	const dir = { core: '00_core', A: '01_tier_a', B: '02_tier_b', C: '03_tier_c' }[tier];
	return { name, tier, domain, title, privilege, status, milestone, mutating, alwaysApprove: always !== false, alwaysFor: typeof always === 'string' ? always : undefined, spec: `plans/specs/${dir}/${name}.md` };
};

/** Every Tier C helper runs as root only through the broker, which takes jobs from ulad alone. */
const BROKER = 'root via ula-tierc-broker (jobs from ulad only)';

/** Moved to Tier C after its spec was written: the spec file still lives under 02_tier_b. */
const specIn = (spec: HelperSpec, dir: string): HelperSpec => ({ ...spec, spec: `plans/specs/${dir}/${spec.name}.md` });

/** Every binary in the full ULA spec (plans/specs/**). Source of truth for the Helpers module. */
export const HELPERS: HelperSpec[] = [
	h('ulad', 'core', 'core', 'Control-plane daemon: LLM router, DLP, store, Web UI, streamer', 'UID ulad, GID ula-net', 'implemented', 'poc'),
	h('ula-worker', 'core', 'core', 'Isolated worker executor & :99 X11 owner', 'UID ula, ula-worker.slice', 'implemented', 'poc'),
	h('ula', 'core', 'core', 'Operator CLI (talks to operator.sock)', 'ula-operator group', 'implemented', 'poc'),
	h('ula-tierc-broker', 'core', 'core', 'Root broker for Tier C helpers', 'root, accepts UID ulad only', 'implemented', 'm1'),
	h('ulad-svc', 'core', 'core', 'Windows Tier C broker (planning)', 'SYSTEM (SCM)', 'planned', 'phase3'),

	h('ula-see', 'A', 'perception', '4-tier virtual display perception', 'none', 'implemented', 'poc'),
	h('ula-gui', 'A', 'perception', 'Human-kinematics mouse & GUI input driver', 'none', 'implemented', 'poc', true),
	h('ula-launch', 'A', 'perception', ':99-isolated app & terminal launcher', 'none', 'implemented', 'poc'),
	h('ula-doc', 'A', 'perception', 'Section-indexed documentation & wiki reader', 'none (doc-proxy.sock)', 'implemented', 'poc'),
	h('ula-slice', 'A', 'perception', 'Deterministic task log slicer', 'none', 'implemented', 'poc'),
	h('ula-fs', 'A', 'perception', 'Safe workspace filesystem helper', 'none', 'implemented', 'poc'),
	h('ula-hw-probe', 'A', 'perception', 'Unprivileged hardware & kernel advisor', 'none', 'implemented', 'poc'),
	h('ula-pkg-verify', 'A', 'perception', 'Installed files compared with the package database', 'none', 'implemented', 'm3'),
	h('ula-sec-audit', 'A', 'perception', 'lynis security audit without root', 'none', 'implemented', 'm3'),

	h('ula-dmesg', 'B', 'B1', 'Kernel ring buffer reader', 'cap_syslog', 'implemented', 'poc'),
	h('ula-crash-irq-diag', 'B', 'B1', 'Kernel crash, ECC memory & IRQ storm inspector', 'cap_dac_read_search (only while copying crash records)', 'implemented', 'm3'),
	h('ula-proc-diag', 'B', 'B1', 'Process locks, D-state stack & PSI inspector', 'cap_sys_ptrace, cap_dac_read_search (only in a scanner process)', 'implemented', 'm3'),
	h('ula-svc', 'B', 'B2', 'Scoped system service lifecycle controller', 'D-Bus / polkit', 'implemented', 'poc', true),
	h('ula-journal', 'B', 'B2', 'Filtered system journal reader', 'setgid systemd-journal', 'implemented', 'poc'),
	h('ula-dmi-acpi', 'B', 'B3', 'SMBIOS/DMI, ACPI tables & GPE storm inspector', 'cap_dac_read_search (only while copying the tables)', 'implemented', 'm3'),
	h('ula-pci-diag', 'B', 'B3', 'PCIe extended config space inspector', 'cap_sys_admin (only around open)', 'implemented', 'poc'),
	h('ula-usb-ctl', 'B', 'B3', 'USB reset, autosuspend & driver rebind', 'cap_dac_override (only while opening the files of one action)', 'implemented', 'm3'),
	h('ula-gpu-diag', 'B', 'B3', 'DRM/KMS debugfs & connector EDID inspector', 'cap_dac_read_search', 'planned', 'm3'),
	h('ula-power-thermal', 'B', 'B3', 'Temperatures, throttling & battery; governor, turbo & ASPM until reboot', 'cap_dac_override (only while opening one setting)', 'implemented', 'm3'),
	h('ula-net-ctl', 'B', 'B4', 'Link, Wi-Fi scan, ethtool & net sysctl controller', 'cap_net_admin', 'implemented', 'poc', true),
	h('ula-net-diag', 'B', 'B4', 'ICMP, ARP, PMTUD, DHCP dry-run & LLDP', 'cap_net_raw, cap_net_bind_service', 'implemented', 'poc'),
	h('ula-sock-diag', 'B', 'B4', 'Socket-to-PID / unit ownership inspector', 'cap_sys_ptrace, cap_dac_read_search', 'implemented', 'poc'),
	h('ula-fw-diag', 'B', 'B4', 'Read-only firewall & conntrack inspector', 'cap_net_admin', 'implemented', 'poc'),
	h('ula-bt-ctl', 'B', 'B4', 'Bluetooth HCI reset, firmware & safe scan', 'cap_net_admin, cap_net_raw', 'planned', 'm3', true),
	h('ula-smart-diag', 'B', 'B5', 'Read-only SMART / NVMe health inspector', 'cap_dac_read_search, cap_sys_rawio, cap_sys_admin (one per step)', 'implemented', 'm3'),
	h('ula-fs-diag', 'B', 'B5', 'Superblock, UUID, RAID & LVM metadata inspector', 'cap_dac_read_search (only for one open)', 'implemented', 'm3'),
	h('ula-uinput', 'B', 'B6', 'Seat-isolated virtual input & curved mouse fallback', 'setgid ula-uinput', 'implemented', 'poc'),
	h('ula-input-diag', 'B', 'B6', 'Zero-keylogging input capability inspector', 'setgid input, ioctl-only (no reads)', 'planned', 'm3'),
	h('ula-av-diag', 'B', 'B6', 'Sound/camera device metadata (no capture)', 'cap_dac_read_search (read-only opens)', 'planned', 'm3'),
	h('ula-rt-test', 'B', 'B6', 'Real-time audio scheduling & priority helper', 'cap_sys_nice', 'planned', 'm3'),
	h('ula-time-ctl', 'B', 'B6', 'RTC status & forward-only clock recovery', 'cap_sys_time', 'planned', 'm3', true),

	h('ula-etc-snapshot', 'C', 'C', 'Sanitized /etc & package-manifest git history', BROKER, 'implemented', 'poc', true),
	h('ula-etc-patch', 'C', 'C', 'Validated /etc patcher & blind secret injector', BROKER, 'implemented', 'poc', true),
	h('ula-pkg-install', 'C', 'C', 'Package installer: availability, source & size checked first', BROKER, 'implemented', 'poc', true, 'install'),
	h('ula-pkg-local', 'C', 'C', 'Inspected, SHA-256-pinned local package install', BROKER, 'implemented', 'm2', true, true),
	h('ula-fw-install', 'C', 'C', 'Firmware install into updates/ with provenance & rollback', BROKER, 'implemented', 'm2', true, true),
	h('ula-cert-op', 'C', 'C', 'Root-side TLS/SSH/WireGuard keys, public material only', BROKER, 'implemented', 'm2', true),
	h('ula-fsck', 'C', 'C', 'Check and repair ext, XFS & FAT with the confined stock tool', BROKER, 'implemented', 'm3', false, 'repair'),
	specIn(h('ula-kmod', 'C', 'C', 'Kernel module loader & parameter tester', 'root via ula-tierc-broker', 'planned', 'm3', true, true), '02_tier_b'),
	specIn(h('ula-mount-ctl', 'C', 'C', 'Scoped read-only diagnostic mount controller', 'root via ula-tierc-broker', 'planned', 'm3'), '02_tier_b')
];

export const helperByName = (name: string) => HELPERS.find((x) => x.name === name);
