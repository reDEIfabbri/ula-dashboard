import type { HelperCatalog, HelperEntry, HelperTier } from '../api/types.ts';
import type { MilestoneId } from './roadmap.ts';

/**
 * ulad serves the facts about its helpers and what asks for approval (GET /api/helpers).
 * Do not write them down here. This file only has what ulad cannot report: its own
 * binaries, and helpers that are not built yet.
 */

export interface CoreBinary {
	name: string;
	title: string;
	privilege: string;
}

export const CORE: readonly CoreBinary[] = [
	{ name: 'ulad', title: 'Control-plane daemon: LLM router, DLP, store, Web UI, streamer', privilege: 'UID ulad, GID ula-net' },
	{ name: 'ula-worker', title: 'Isolated worker executor & :99 X11 owner', privilege: 'UID ula, ula-worker.slice' },
	{ name: 'ula', title: 'Operator CLI (talks to operator.sock)', privilege: 'ula-operator group' },
	{ name: 'ula-tierc-broker', title: 'Root broker for Tier C helpers', privilege: 'root, accepts UID ulad only' }
];

export interface PlannedHelper {
	name: string;
	tier: HelperTier;
	title: string;
	milestone: MilestoneId;
}

const PLANNED: readonly PlannedHelper[] = [
	{ name: 'ula-bt-ctl', tier: 'B', title: 'Bluetooth HCI reset, firmware & safe scan', milestone: 'm3' },
	{ name: 'ula-av-diag', tier: 'B', title: 'Sound/camera device metadata (no capture)', milestone: 'm3' },
	{ name: 'ula-time-ctl', tier: 'B', title: 'RTC status & forward-only clock recovery', milestone: 'm3' },
	{ name: 'ulad-svc', tier: 'core', title: 'Windows Tier C broker (planning)', milestone: 'phase3' }
];

/** Planned helpers that this ulad does not have yet. */
export function plannedHelpers(catalog: HelperCatalog): PlannedHelper[] {
	return PLANNED.filter((p) => !findHelper(catalog, p.name));
}

export function findHelper(catalog: HelperCatalog | null | undefined, name: string): HelperEntry | undefined {
	return catalog?.helpers.find((h) => h.name === name);
}

/** What always asks for this helper: `''` for the whole helper, `'install'` for one action, undefined for nothing. */
export function alwaysAsks(catalog: HelperCatalog, name: string): string | undefined {
	const calls = catalog.approval.always.filter((c) => c === name || c.startsWith(`${name} `));
	return calls.length ? calls.map((c) => c.slice(name.length + 1)).filter(Boolean).join(', ') : undefined;
}
