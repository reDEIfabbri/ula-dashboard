import { describe, expect, it } from 'vitest';
import { HELPERS, helperByName } from './helpers.ts';

describe('helper catalog', () => {
	it('has 9 Tier A, 22 Tier B and 9 Tier C helpers', () => {
		const count = (tier: string) => HELPERS.filter((h) => h.tier === tier).length;
		expect({ A: count('A'), B: count('B'), C: count('C') }).toEqual({ A: 9, B: 22, C: 9 });
	});

	it('never mentions sudoers: there is no sudoers rule any more', () => {
		expect(HELPERS.filter((h) => /sudoers/i.test(h.privilege)).map((h) => h.name)).toEqual([]);
	});

	it('runs every Tier C helper through ula-tierc-broker', () => {
		for (const h of HELPERS.filter((x) => x.tier === 'C')) expect(h.privilege, h.name).toMatch(/^root via ula-tierc-broker/);
	});

	it('marks exactly the helpers ulad always asks for', () => {
		expect(HELPERS.filter((h) => h.alwaysApprove).map((h) => h.name).sort()).toEqual(['ula-fsck', 'ula-fw-install', 'ula-kmod', 'ula-pkg-install', 'ula-pkg-local']);
	});

	it('has unique names', () => {
		expect(new Set(HELPERS.map((h) => h.name)).size).toBe(HELPERS.length);
		expect(helperByName('ula-tierc-broker')?.tier).toBe('core');
	});

	it('does not claim replay for changes ulad leaves out of reproduce.sh (isReplayableEntry)', () => {
		const replayed = HELPERS.filter((x) => x.mutating).map((x) => x.name);
		for (const name of ['ula-usb-ctl', 'ula-power-thermal', 'ula-fsck']) expect(replayed).not.toContain(name);
	});
});
