import { describe, expect, it } from 'vitest';
import { ETC_PATCH_PENDING, FW_INSTALL_PENDING, PKG_LOCAL_PENDING } from '../api/mock/inspect-fixtures.ts';
import { parseApprovalRequest, rollbackNote } from './approval-request.ts';

describe('parseApprovalRequest', () => {
	it('splits a pkg-local request into command and report', () => {
		const r = parseApprovalRequest(PKG_LOCAL_PENDING);
		expect(r.command).toMatch(/^ula-pkg-local install --sha256 /);
		expect(r.command).not.toContain('\n');
		expect(r.tool).toBe('ula-pkg-local');
		expect(r.helper?.alwaysApprove).toBe(true);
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
		expect(r.helper?.alwaysApprove).toBe(false);
		expect(parseApprovalRequest(undefined)).toMatchObject({ command: '', tool: '' });
		expect(parseApprovalRequest('/usr/local/libexec/ula/ula-kmod load acme').tool).toBe('ula-kmod');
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
});
