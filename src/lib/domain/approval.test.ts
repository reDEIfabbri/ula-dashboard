import { describe, expect, it } from 'vitest';
import type { ApprovalPolicy } from '../api/types.ts';
import { DEFAULT_POLICY, policyLabel, requiresApproval, resolvePolicy } from './approval.ts';

/** Expected behaviour of ulad's requiresApproval (cmd/ulad/main.go at UserLevelAssistant 60650c0). */
const ALWAYS = ['ula-pkg-local', 'ula-fw-install', 'ula-kmod'];
const EXPECTED: Record<ApprovalPolicy, string[]> = {
	tier_c_all: [...ALWAYS, 'ula-etc-patch', 'ula-pkg-install', 'ula-cert-op'],
	tier_c_pkg: [...ALWAYS, 'ula-pkg-install'],
	auto: ALWAYS
};
const TOOLS = ['ula-etc-snapshot', 'ula-etc-patch', 'ula-pkg-install', 'ula-pkg-local', 'ula-fw-install', 'ula-cert-op', 'ula-kmod', 'ula-mount-ctl', 'ula-net-ctl', 'ula-see'];

describe('approval policy', () => {
	for (const policy of Object.keys(EXPECTED) as ApprovalPolicy[]) {
		it(`${policy} pauses for exactly its helper set`, () => {
			expect(TOOLS.filter((t) => requiresApproval(policy, t, ['install'])).sort()).toEqual([...EXPECTED[policy]].sort());
		});
	}

	it('never asks for inspect or cert-op pubinfo', () => {
		for (const policy of Object.keys(EXPECTED) as ApprovalPolicy[]) {
			expect(requiresApproval(policy, 'ula-pkg-local', ['inspect', 'x.deb'])).toBe(false);
			expect(requiresApproval(policy, 'ula-fw-install', ['inspect', 'x.ucode'])).toBe(false);
			expect(requiresApproval(policy, 'ula-cert-op', ['pubinfo', 'wg0'])).toBe(false);
		}
	});

	it('defaults and fails safe to tier_c_all', () => {
		expect(DEFAULT_POLICY).toBe('tier_c_all');
		expect(resolvePolicy(undefined)).toEqual({ policy: 'tier_c_all' });
		expect(resolvePolicy('tier_c_pkg')).toEqual({ policy: 'tier_c_pkg' });
		const odd = resolvePolicy('autonomous');
		expect(odd).toEqual({ policy: 'tier_c_all', unrecognized: 'autonomous' });
		expect(policyLabel(odd)).toBe('tier_c_all (unrecognized value "autonomous")');
	});
});
