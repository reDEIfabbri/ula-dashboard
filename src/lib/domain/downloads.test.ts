import { describe, expect, it } from 'vitest';
import { fixtureFetchLog } from '../api/mock/fixtures.ts';
import { FW_INSTALL_PENDING, PKG_LOCAL_PENDING } from '../api/mock/inspect-fixtures.ts';
import { filterDownloads, formatBytes, hostRule, modeInfo, normalizePolicy, unlistedHosts, urlFile, urlHost, visibleAscii } from './downloads.ts';
import { parseApprovalRequest } from './approval-request.ts';

describe('fetch policy helpers', () => {
	it('describes every mode from the user guide, and passes unknown ones through', () => {
		expect(modeInfo('sources').title).toMatch(/default/);
		expect(modeInfo('off').allows).toMatch(/Nothing/);
		expect(modeInfo('any').tone).toBe('warning');
		expect(modeInfo('weird')).toMatchObject({ title: 'weird', tone: 'neutral' });
	});

	it('explains wildcard hosts as ula-config(5) does', () => {
		expect(hostRule('*.pkg.corp.example')).toBe('every subdomain of pkg.corp.example (not pkg.corp.example itself)');
		expect(hostRule('github.com')).toBe('this host only');
	});

	it('treats null lists as empty', () => {
		const p = normalizePolicy({ mode: 'sources', allowed_hosts: null, allowed_ports: null, allow_plain_http: true, max_bytes: 1, package_proxy: true, source_hosts: null });
		expect(p).toMatchObject({ allowed_hosts: [], allowed_ports: [], source_hosts: [] });
	});

	it('says what ask_unlisted does, in mode any only', () => {
		expect(unlistedHosts({ mode: 'any', ask_unlisted: true })?.text).toBe('ULA asks you first');
		expect(unlistedHosts({ mode: 'any', ask_unlisted: false })?.text).toBe('Downloaded without asking');
		expect(unlistedHosts({ mode: 'any' })?.text).toBe('Downloaded without asking'); // older ulad
		for (const mode of ['off', 'allowlist', 'sources', 'weird']) expect(unlistedHosts({ mode, ask_unlisted: true })).toBeUndefined();
	});

	it('makes look-alike and direction-changing characters visible', () => {
		expect(visibleAscii('https://example.org/a?b=c')).toBe('https://example.org/a?b=c');
		expect(visibleAscii('https://ex\u0430mple.org/\u202egpj')).toBe('https://ex\\u0430mple.org/\\u202egpj');
		expect(visibleAscii('\u{1f600}')).toBe('\\U0001f600');
	});

	it('formats sizes in binary units', () => {
		expect(formatBytes(536870912)).toBe('512 MiB');
		expect(formatBytes(1536)).toBe('1.5 KiB');
		expect(formatBytes(900)).toBe('900 B');
		expect(formatBytes(-1)).toBe('—');
	});
});

describe('download log helpers', () => {
	it('labels URLs by file and host, and survives unparsable ones', () => {
		const url = 'https://git.kernel.org/pub/scm/linux/kernel/git/firmware/linux-firmware.git/plain/iwlwifi-cc-a0-77.ucode';
		expect(urlFile(url)).toBe('iwlwifi-cc-a0-77.ucode');
		expect(urlHost(url)).toBe('git.kernel.org');
		expect(urlFile('[MASKED_SECRET]')).toBe('[MASKED_SECRET]');
		expect(urlHost('not a url')).toBe('not a url');
	});

	it('filters by URL, SHA-256 or task, case-insensitively', () => {
		expect(filterDownloads(fixtureFetchLog, '')).toHaveLength(fixtureFetchLog.length);
		expect(filterDownloads(fixtureFetchLog, 'TASK-0008').map((e) => e.task)).toEqual(['task-0008']);
		expect(filterDownloads(fixtureFetchLog, 'wireguard')).toHaveLength(1);
		expect(filterDownloads(fixtureFetchLog, fixtureFetchLog[0]!.sha256.slice(0, 10))).toHaveLength(1);
	});

	it('preview data agrees with the sample approvals (PROVENANCE)', () => {
		const shaOf = (pending: string) => /--sha256 ([0-9a-f]{64})/.exec(pending)?.[1];
		const fw = parseApprovalRequest({ pending_command: FW_INSTALL_PENDING });
		expect(fw.report!.facts[0]?.warn).toBe(false);
		expect(fixtureFetchLog.some((e) => e.sha256 === shaOf(FW_INSTALL_PENDING))).toBe(true);
		const pkg = parseApprovalRequest({ pending_command: PKG_LOCAL_PENDING });
		expect(pkg.report!.facts[0]?.warn).toBe(true);
		expect(fixtureFetchLog.some((e) => e.sha256 === shaOf(PKG_LOCAL_PENDING))).toBe(false);
	});
});
