import { describe, expect, it } from 'vitest';
import type { HelperCatalog } from '../api/types.ts';
import { fixtureHelpers } from '../api/mock/fixtures.ts';
import { alwaysAsks, CORE, findHelper, plannedHelpers } from './helpers.ts';

const served = (...names: string[]): HelperCatalog => ({
	helpers: names.map((name) => ({ name, tier: 'B', area: 'x', title: 'x', privilege: 'none', replay: false })),
	approval: { always: [], policies: { tier_c_all: [], tier_c_pkg: [], auto: [] }, never: [] }
});

describe('helper catalog', () => {
	it('drops a planned helper as soon as ulad has it', () => {
		const names = (c: HelperCatalog) => plannedHelpers(c).map((p) => p.name);
		expect(names(served())).toContain('ula-bt-ctl');
		expect(names(served('ula-bt-ctl'))).not.toContain('ula-bt-ctl');
	});

	it('keeps no copy of a helper that ulad reports', () => {
		for (const c of CORE) expect(findHelper(fixtureHelpers, c.name), c.name).toBeUndefined();
	});

	it('reads what always asks from the served rules', () => {
		const c = served('ula-a', 'ula-ab', 'ula-c');
		c.approval.always = ['ula-a install', 'ula-a remove', 'ula-ab'];
		expect(alwaysAsks(c, 'ula-a')).toBe('install, remove');
		expect(alwaysAsks(c, 'ula-ab')).toBe('');
		expect(alwaysAsks(c, 'ula-c')).toBeUndefined();
	});

	it('finds nothing without a catalog', () => {
		expect(findHelper(null, 'ula-see')).toBeUndefined();
	});
});
