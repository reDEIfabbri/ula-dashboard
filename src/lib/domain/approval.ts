import type { ApprovalPolicy, HelperApprovals } from '../api/types.ts';

/**
 * The dashboard never enforces anything, and it has no copy of the rules: what asks for
 * approval comes from ulad (`approval` in GET /api/helpers).
 */

/** ulad's fallback when approval_policy is unset or unrecognized. */
export const DEFAULT_POLICY: ApprovalPolicy = 'tier_c_all';

export const POLICY_IDS: readonly ApprovalPolicy[] = ['tier_c_all', 'tier_c_pkg', 'auto'];

/** What another policy asks about and `policy` does not. */
export function runsUnasked(rules: HelperApprovals, policy: ApprovalPolicy): string[] {
	const all = new Set(POLICY_IDS.flatMap((p) => rules.policies[p] ?? []));
	return [...all].filter((call) => !(rules.policies[policy] ?? []).includes(call));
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
