import type { FetchLogEntry, FetchPolicy } from '../api/types.ts';

/**
 * Wording for the [fetch] policy, from UserLevelAssistant docs/guide/downloads.md and
 * ula-config(5) (checked at 4a7b019). The dashboard only shows the policy; it is changed in
 * /etc/ula/config.toml.
 */

export const FETCH_CONFIG = '/etc/ula/config.toml';
export const FETCH_RESTART = 'sudo systemctl restart ulad';

export interface ModeInfo {
	title: string;
	allows: string;
	tone: 'success' | 'info' | 'warning' | 'neutral';
}

export const FETCH_MODES: Record<string, ModeInfo> = {
	off: { title: 'No downloads', allows: 'Nothing can be downloaded.', tone: 'success' },
	allowlist: { title: 'Allowed hosts only', allows: 'Only the allowed hosts below.', tone: 'info' },
	sources: {
		title: 'Package sources (default)',
		allows: 'The hosts in your apt sources and pacman mirror list, plus the allowed hosts below.',
		tone: 'info'
	},
	any: { title: 'Any public host', allows: 'Any public host on the internet.', tone: 'warning' }
};

/** What happens with hosts outside allowed_hosts in mode "any"; undefined in every other mode, where ask_unlisted has no effect. */
export function unlistedHosts(p: Pick<FetchPolicy, 'mode' | 'ask_unlisted'>): { text: string; detail: string } | undefined {
	if (p.mode !== 'any') return undefined;
	return p.ask_unlisted
		? { text: 'ULA asks you first', detail: 'each download with ula-fetch, under every approval policy. Package installs ask anyway.' }
		: { text: 'Downloaded without asking', detail: 'set ask_unlisted = true to be asked first' };
}

/** Unknown modes are shown as they are; ulad refuses to start with an invalid [fetch]. */
export const modeInfo = (mode: string): ModeInfo =>
	FETCH_MODES[mode] ?? { title: mode, allows: 'Unknown mode reported by ulad.', tone: 'neutral' };

/** Rules that hold in every mode (downloads.md "Choosing how open to be"). */
export const ALWAYS_RULES = [
	'Only downloads: uploads (POST, PUT) are refused.',
	'Every redirect is checked again.',
	'URLs that contain a stored secret are refused.',
	'Local-network addresses are refused unless the host is in allowed hosts.'
];

/** ulad always sends arrays (checked at 4a7b019); a null list is still treated as empty, defensively. */
export function normalizePolicy(p: FetchPolicy): FetchPolicy & { allowed_hosts: string[]; allowed_ports: number[]; source_hosts: string[] } {
	return { ...p, allowed_hosts: p.allowed_hosts ?? [], allowed_ports: p.allowed_ports ?? [], source_hosts: p.source_hosts ?? [] };
}

/** `*.example.com` matches every subdomain, not example.com itself. */
export function hostRule(host: string): string {
	return host.startsWith('*.') ? `every subdomain of ${host.slice(2)} (not ${host.slice(2)} itself)` : 'this host only';
}

const UNITS = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];

export function formatBytes(n: number): string {
	if (!Number.isFinite(n) || n < 0) return '—';
	let i = 0;
	let v = n;
	while (v >= 1024 && i < UNITS.length - 1) {
		v /= 1024;
		i++;
	}
	return `${i === 0 || Number.isInteger(v) ? v : v.toFixed(1)} ${UNITS[i]}`;
}

/** Host of a (scrubbed) URL, or the URL itself if it does not parse. */
export function urlHost(url: string): string {
	try {
		return new URL(url).host || url;
	} catch {
		return url;
	}
}

/** Makes look-alike letters, invisible and direction-changing characters visible, as ulad does for the host. */
export function visibleAscii(text: string): string {
	return text.replace(/[^\x20-\x7e]/gu, (c) => {
		const n = c.codePointAt(0)!;
		return n > 0xffff ? `\\U${n.toString(16).padStart(8, '0')}` : `\\u${n.toString(16).padStart(4, '0')}`;
	});
}

/** Last path segment, for a short label ("iwlwifi-cc-a0-77.ucode"). */
export function urlFile(url: string): string {
	try {
		const seg = new URL(url).pathname.split('/').filter(Boolean).at(-1);
		return seg ? decodeURIComponent(seg) : url;
	} catch {
		return url;
	}
}

/** Case-insensitive match on URL, SHA-256 or task id. */
export function filterDownloads(entries: readonly FetchLogEntry[], q: string): FetchLogEntry[] {
	const needle = q.trim().toLowerCase();
	if (!needle) return [...entries];
	return entries.filter((e) => `${e.url} ${e.sha256} ${e.task ?? ''}`.toLowerCase().includes(needle));
}
