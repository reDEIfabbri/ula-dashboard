import { describe, expect, it } from 'vitest';
import { ETC_PATCH_DIFF_PENDING, ETC_PATCH_PENDING, FETCH_PENDING, FSCK_REPAIR_PENDING, FW_INSTALL_PENDING, PKG_INSTALL_PENDING, PKG_LOCAL_PENDING } from '../api/mock/inspect-fixtures.ts';
import { fixtureHelpers } from '../api/mock/fixtures.ts';
import { parseApprovalRequest as parseFull, reasonLabel, rollbackNote } from './approval-request.ts';

/** As an older ulad sends it: pending_command only. */
const parseApprovalRequest = (pending_command?: string) => parseFull({ pending_command }, fixtureHelpers);

describe('parseApprovalRequest', () => {
	it('splits a pkg-local request into command and report', () => {
		const r = parseApprovalRequest(PKG_LOCAL_PENDING);
		expect(r.command).toMatch(/^ula-pkg-local install --sha256 /);
		expect(r.command).not.toContain('\n');
		expect(r.tool).toBe('ula-pkg-local');
		expect(r.helper?.tier).toBe('C');
		expect(r.report!.kind).toBe('inspect');
		expect(r.report!.lines.length).toBeGreaterThan(150);
		expect(r.report!.scripts).toBe(2);
		expect(r.report!.blocks).toBe(1);
	});

	it('keeps the same one-line facts as ulad inspectSummary and flags unfetched files', () => {
		const r = parseApprovalRequest(PKG_LOCAL_PENDING);
		expect(r.report!.facts.map((f) => f.tag)).toEqual(['PROVENANCE', 'PACKAGE', 'DEPENDS', 'FILES', 'SCRIPTS']);
		expect(r.report!.facts[0]?.warn).toBe(true);
	});

	it('tones BLOCK as danger and SCRIPT as warning, but never script bodies', () => {
		const lines = parseApprovalRequest(PKG_LOCAL_PENDING).report!.lines;
		expect(lines.filter((l) => l.tone === 'danger').map((l) => l.text)).toEqual(['BLOCK script=postinst mentions="curl"']);
		expect(lines.filter((l) => l.tone === 'warning').every((l) => l.text.startsWith('SCRIPT name='))).toBe(true);
		const body = lines.find((l) => l.text.includes('BLOCK inside a script'));
		expect(body).toMatchObject({ tone: 'plain', tag: undefined });
		expect(lines.find((l) => l.text.startsWith('SCRIPTS '))?.tone).toBe('plain');
	});

	it('parses a fw-install request fetched by ula-fetch', () => {
		const r = parseApprovalRequest(FW_INSTALL_PENDING);
		expect(r.tool).toBe('ula-fw-install');
		expect(r.report!.facts.map((f) => f.tag)).toEqual(['PROVENANCE', 'FW_INSPECT', 'FW_TARGET']);
		expect(r.report!.facts[0]?.warn).toBe(false);
		expect(r.report!).toMatchObject({ scripts: 0, blocks: 0 });
	});

	it('leaves a plain command without a report', () => {
		const r = parseApprovalRequest(ETC_PATCH_PENDING);
		expect(r).toMatchObject({ command: ETC_PATCH_PENDING, tool: 'ula-etc-patch' });
		expect(r.report).toBeUndefined();
		expect(r.helper?.name).toBe('ula-etc-patch');
		expect(parseFull({ pending_command: ETC_PATCH_PENDING }).helper).toBeUndefined();
		expect(r.reason).toBeUndefined();
		expect(parseApprovalRequest(undefined)).toMatchObject({ command: '', tool: '' });
		expect(parseApprovalRequest('/usr/local/libexec/ula/ula-kmod load acme').tool).toBe('ula-kmod');
	});
});

describe('pending_tool and approval_reason', () => {
	it('prefers what ulad reports', () => {
		const r = parseFull({ pending_command: 'ula-svc restart nginx', pending_tool: 'ula-svc', approval_reason: 'requested' });
		expect(r).toMatchObject({ tool: 'ula-svc', reason: 'requested' });
		// pending_tool wins over the first word of the command line
		expect(parseFull({ pending_command: 'env X=1 ula-pkg-install foo', pending_tool: 'ula-pkg-install' }).tool).toBe('ula-pkg-install');
	});

	it('falls back to the command and the local catalog for older ulad builds', () => {
		expect(parseApprovalRequest(PKG_LOCAL_PENDING)).toMatchObject({ tool: 'ula-pkg-local', reason: undefined });
		expect(parseApprovalRequest('ula-pkg-install foo')).toMatchObject({ tool: 'ula-pkg-install', reason: undefined });
	});

	it('labels every reason', () => {
		expect(reasonLabel('always')?.text).toBe('Always requires approval');
		expect(reasonLabel('policy')?.text).toBe('Required by policy');
		expect(reasonLabel('requested')?.text).toBe('Requested by the AI');
		expect(reasonLabel('future_reason')?.text).toBe('Reason: future_reason');
		expect(reasonLabel(undefined)).toBeUndefined();
		expect(reasonLabel('')).toBeUndefined();
	});
});

describe('package check and repair plan', () => {
	const warned = (r: ReturnType<typeof parseFull>) => r.report!.facts.filter((f) => f.warn).map((f) => f.tag);

	it('reads the ula-pkg-install check', () => {
		const r = parseFull({ pending_command: PKG_INSTALL_PENDING, pending_tool: 'ula-pkg-install', approval_reason: 'always' });
		expect(r).toMatchObject({ command: 'ula-pkg-install install -- pipewire-jack qjackctl', reason: 'always' });
		expect(r.report!.kind).toBe('inspect');
		expect(r.report!.facts.map((f) => f.tag)).toEqual(['PKG_CHECK', 'PKG_CHECK', 'PKG_PLAN', 'PKG_ALL', 'WARN']);
		expect(warned(r)).toEqual(['WARN']);
		expect(r.report!.lines.filter((l) => l.tone === 'warning').map((l) => l.tag)).toEqual(['WARN']);
	});

	it('warns when a ula-fsck repair cannot be undone', () => {
		const r = parseFull({ pending_command: FSCK_REPAIR_PENDING, pending_tool: 'ula-fsck', approval_reason: 'always' }, fixtureHelpers);
		expect(r.helper?.tier).toBe('C');
		expect(r.report!.facts.map((f) => f.tag)).toEqual(['REPAIR_PLAN', 'UNDO']);
		expect(warned(r)).toEqual(['UNDO']);
		const undoable = parseFull({ pending_command: FSCK_REPAIR_PENDING.replace(/UNDO none.*/, 'UNDO file with every overwritten block in /var/lib/ula-fsck (free_mib=16201)') });
		expect(warned(undoable)).toEqual([]);
		expect(rollbackNote('ula-fsck')).toMatch(/does not undo a repair/);
		expect(rollbackNote('ula-fsck')).not.toMatch(/snapshot/);
	});
});

describe('download from a host that is not allowed', () => {
	const ask = (host: string, url: string) =>
		parseFull({ pending_command: `ula-fetch --out x ${url}\n\nFETCH_HOST "${host}" is not in allowed_hosts. Nothing has been sent to it yet.`, pending_tool: 'ula-fetch', approval_reason: 'always' });

	it('shows host and full address instead of a report', () => {
		const r = parseFull({ pending_command: FETCH_PENDING, pending_tool: 'ula-fetch', approval_reason: 'always' }, fixtureHelpers);
		expect(r.download).toEqual({
			host: 'downloads.acme-wifi.example',
			url: 'https://downloads.acme-wifi.example/linux/acme-ax55-dkms_2.1.0_all.deb?src=ula',
			unusualHost: false
		});
		expect(r.report).toBeUndefined();
		expect(r.helper?.name).toBe('ula-fetch');
		expect(rollbackNote('ula-fetch')).toMatch(/cannot take back/);
	});

	it('keeps the escapes of ulad and flags names that can imitate another', () => {
		const r = ask('ex\\u0430mple.org', 'https://ex\u0430mple.org/f');
		expect(r.download).toEqual({ host: 'ex\\u0430mple.org', url: 'https://ex\\u0430mple.org/f', unusualHost: true });
		expect(ask('xn--exmple-4nf.org', 'https://xn--exmple-4nf.org/f').download?.unusualHost).toBe(true);
		expect(ask('a.xn--p1ai', 'https://a.xn--p1ai/f').download?.unusualHost).toBe(true);
	});

	it('trusts the host of ulad, not what the address looks like', () => {
		expect(ask('evil.example', 'https://github.com@evil.example/f').download?.host).toBe('evil.example');
	});

	it('works without the line, and hides nothing it does not know', () => {
		const own = parseFull({ pending_command: 'ula-fetch https://github.com/x', pending_tool: 'ula-fetch', approval_reason: 'requested' });
		expect(own.download).toEqual({ host: undefined, url: 'https://github.com/x', unusualHost: false });
		const more = parseFull({ pending_command: `${FETCH_PENDING}\nWARN something new`, pending_tool: 'ula-fetch' });
		expect(more.report?.lines).toHaveLength(2);
		expect(parseApprovalRequest(PKG_INSTALL_PENDING).download).toBeUndefined();
	});
});

describe('ula-etc-patch --diff preview', () => {
	const r = parseFull({ pending_command: ETC_PATCH_DIFF_PENDING, pending_tool: 'ula-etc-patch', approval_reason: 'policy' });

	it('is read as a diff with an ETC_DIFF fact and notes', () => {
		expect(r.command).toMatch(/^ula-etc-patch --target /);
		expect(r.report!.kind).toBe('etc-diff');
		expect(r.report!.facts.map((f) => f.tag)).toEqual(['ETC_DIFF']);
		expect(r.report!.facts[0]?.value).toMatch(/status=changed .*added=3 removed=2/);
		expect(r.report!.notes).toHaveLength(1);
	});

	it('counts added and removed lines, matching the ETC_DIFF line', () => {
		expect(r.report!).toMatchObject({ added: 3, removed: 2, scripts: 0, blocks: 0 });
	});

	it('tones headers, hunks and body lines', () => {
		const tone = (text: string) => r.report!.lines.find((l) => l.text === text)?.tone;
		expect(tone('--- /etc/NetworkManager/system-connections/MyWorkshopNet.nmconnection')).toBe('meta');
		expect(tone('@@ -4,9 +4,10 @@')).toBe('hunk');
		expect(tone('+mode=infrastructure')).toBe('added');
		expect(tone('-mode=adhoc')).toBe('removed');
		expect(tone(' type=wifi')).toBe('plain');
	});

	it('reads a removed line that starts with "--" as removed, not as a header', () => {
		const p = parseFull({ pending_command: 'ula-etc-patch --target /etc/x\n\nETC_DIFF target=/etc/x status=changed\n--- /etc/x\n+++ /etc/x (after patch)\n@@ -1,1 +1,1 @@\n--- old comment\n+++ new comment' });
		expect(p.report!.lines.slice(-2).map((l) => l.tone)).toEqual(['removed', 'added']);
	});
});

describe('rollbackNote', () => {
	it('says what rollback does per helper', () => {
		expect(rollbackNote('ula-etc-patch')).toMatch(/snapshot/);
		expect(rollbackNote('ula-pkg-install')).toMatch(/snapshot/);
		expect(rollbackNote('ula-fw-install')).toMatch(/removes the installed firmware file/);
		expect(rollbackNote('ula-cert-op')).toMatch(/root-only file/);
		expect(rollbackNote('ula-kmod')).toMatch(/kernel code/);
		expect(rollbackNote('ula-see')).toBeUndefined();
	});

	it('explains an etc-patch --grub-rebuild (UserLevelAssistant 9a2be06)', () => {
		const r = parseFull({ pending_command: 'ula-etc-patch --grub-rebuild', pending_tool: 'ula-etc-patch', approval_reason: 'policy' });
		expect(r.command).toBe('ula-etc-patch --grub-rebuild');
		expect(r.report).toBeUndefined();
		expect(rollbackNote(r.tool, r.command)).toMatch(/GRUB's boot menu.*grub\.cfg\.ula-prev/);
		expect(rollbackNote('ula-etc-patch', 'ula-etc-patch --target /etc/default/grub')).toMatch(/snapshot/);
	});
});
