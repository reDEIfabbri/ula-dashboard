import { describe, expect, it } from 'vitest';
import type { HelperApprovals } from '../api/types.ts';
import { DEFAULT_POLICY, policyLabel, resolvePolicy, runsUnasked } from './approval.ts';

describe('approval policy', () => {
	it('names what a policy leaves out, from the served rules', () => {
		const rules: HelperApprovals = { always: ['z'], policies: { tier_c_all: ['a', 'b'], tier_c_pkg: ['b'], auto: [] }, never: [] };
		expect(runsUnasked(rules, 'tier_c_all')).toEqual([]);
		expect(runsUnasked(rules, 'tier_c_pkg')).toEqual(['a']);
		expect(runsUnasked(rules, 'auto')).toEqual(['a', 'b']);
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
