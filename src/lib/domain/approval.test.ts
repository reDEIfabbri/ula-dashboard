import { describe, expect, it } from 'vitest';
import type { ApprovalPolicy } from '../api/types.ts';
import { ALWAYS_APPROVE, DEFAULT_POLICY, POLICY_EXTRA, policyLabel, requiresApproval, resolvePolicy } from './approval.ts';

/** Expected behaviour of ulad's requiresApproval (cmd/ulad/main.go at UserLevelAssistant f583ae6). */
const ALWAYS = ['ula-pkg-install install', 'ula-pkg-local install', 'ula-pkg-local remove', 'ula-fw-install install', 'ula-fw-install remove', 'ula-kmod load', 'ula-fsck repair'];
const EXPECTED: Record<ApprovalPolicy, string[]> = {
	tier_c_all: [...ALWAYS, 'ula-pkg-install update', 'ula-etc-patch --target', 'ula-cert-op wireguard-gen'],
	tier_c_pkg: [...ALWAYS, 'ula-pkg-install update'],
	auto: ALWAYS
};
/** Never asked under any policy. */
const NEVER = [
	'ula-pkg-install check', 'ula-pkg-install install --dry-run', 'ula-pkg-install update --dry-run',
	'ula-pkg-local inspect', 'ula-fw-install inspect', 'ula-cert-op pubinfo',
	'ula-fsck check', 'ula-fsck repair --dry-run',
	'ula-etc-snapshot commit', 'ula-net-ctl link', 'ula-power-thermal --governor', 'ula-pkg-verify', 'ula-sec-audit', 'ula-see --tree'
];
const asks = (policy: ApprovalPolicy, call: string) => {
	const [tool = '', ...args] = call.split(' ');
	return requiresApproval(policy, tool, args);
};

describe('approval policy', () => {
	for (const policy of Object.keys(EXPECTED) as ApprovalPolicy[]) {
		it(`${policy} pauses for exactly its actions`, () => {
			const calls = [...EXPECTED.tier_c_all, ...NEVER];
			expect(calls.filter((c) => asks(policy, c)).sort()).toEqual([...EXPECTED[policy]].sort());
		});
	}

	it('names the subcommand where only one always asks', () => {
		expect([...ALWAYS_APPROVE].sort()).toEqual(['ula-fsck repair', 'ula-fw-install', 'ula-kmod', 'ula-pkg-install install', 'ula-pkg-local']);
		expect(POLICY_EXTRA.auto).toEqual([]);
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
