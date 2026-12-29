import type { ApprovalPolicy } from '../api/types.ts';
import { HELPERS } from './helpers.ts';

/**
 * Mirror of `requiresApproval` in UserLevelAssistant cmd/ulad/main.go (checked at f583ae6).
 * The dashboard never enforces anything; it only explains what ulad will do.
 */

/** ulad's fallback when approval_policy is unset or unrecognized. */
export const DEFAULT_POLICY: ApprovalPolicy = 'tier_c_all';

export const POLICY_IDS: readonly ApprovalPolicy[] = ['tier_c_all', 'tier_c_pkg', 'auto'];

/** What pauses under every policy, including `auto`: a helper, or `helper subcommand`. */
export const ALWAYS_APPROVE: readonly string[] = HELPERS.filter((h) => h.alwaysApprove).map((h) => (h.alwaysFor ? `${h.name} ${h.alwaysFor}` : h.name));

/** What each policy pauses for, on top of ALWAYS_APPROVE, in the same form. */
export const POLICY_EXTRA: Record<ApprovalPolicy, readonly string[]> = {
	tier_c_all: ['ula-etc-patch', 'ula-cert-op', 'ula-pkg-install update'],
	tier_c_pkg: ['ula-pkg-install update'],
	auto: []
};

/** Everything that pauses under `policy`, in a stable order. */
export function pausesFor(policy: ApprovalPolicy): string[] {
	return [...ALWAYS_APPROVE, ...POLICY_EXTRA[policy]];
}

export interface ResolvedPolicy {
	/** The policy ulad actually enforces. */
	policy: ApprovalPolicy;
	/** Set when the stored value is not a known policy (ulad then fails safe to DEFAULT_POLICY). */
	unrecognized?: string;
}

export function resolvePolicy(raw: string | undefined): ResolvedPolicy {
	if (raw === undefined || raw === '') return { policy: DEFAULT_POLICY };
	if ((POLICY_IDS as readonly string[]).includes(raw)) return { policy: raw as ApprovalPolicy };
	return { policy: DEFAULT_POLICY, unrecognized: raw };
}

/** e.g. `tier_c_all` or `tier_c_all (unrecognized value "strict")`. */
export function policyLabel(r: ResolvedPolicy): string {
	return r.unrecognized === undefined ? r.policy : `${r.policy} (unrecognized value "${r.unrecognized}")`;
}

/** Read-only subcommands that never ask, whatever the policy. */
function isReadOnly(tool: string, args: readonly string[]): boolean {
	if ((tool === 'ula-pkg-local' || tool === 'ula-fw-install') && args[0] === 'inspect') return true;
	if ((tool === 'ula-pkg-install' || tool === 'ula-fsck') && (args[0] === 'check' || args.includes('--dry-run'))) return true;
	return tool === 'ula-cert-op' && args[0] === 'pubinfo';
}

/** Would ulad pause before running `tool args…` under `policy`? */
export function requiresApproval(policy: ApprovalPolicy, tool: string, args: readonly string[] = []): boolean {
	if (isReadOnly(tool, args)) return false;
	const rules = pausesFor(policy);
	return rules.includes(tool) || rules.includes(`${tool} ${args[0] ?? ''}`);
}
