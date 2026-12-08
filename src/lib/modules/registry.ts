import type { FeatureId } from '../api/types.ts';
import type { MilestoneId } from '../domain/roadmap.ts';
import type { IconName } from '../ui/icons.ts';

export type NavGroup = 'operate' | 'configure' | 'system';

export const NAV_GROUPS: Record<NavGroup, string> = {
	operate: 'Operate',
	configure: 'Configure',
	system: 'System'
};

/**
 * A dashboard module = one route + one folder under src/lib/modules/<id>/.
 *
 * To add a module:
 *   1. create src/lib/modules/<id>/<Name>Page.svelte
 *   2. add a thin route src/routes/<path>/+page.svelte that renders it
 *   3. register it here
 * The shell (nav, badges, planned/live state) picks it up automatically.
 */
export interface ModuleDefinition {
	id: string;
	title: string;
	href: string;
	icon: IconName;
	group: NavGroup;
	description: string;
	/** Features the module needs from ulad. Missing → module renders in preview mode. */
	requires: FeatureId[];
	/** Roadmap milestone that delivers the backend for this module. */
	milestone: MilestoneId;
	/** Optional nav badge (e.g. pending approvals). */
	badge?: 'approvals' | 'paused';
}

export const MODULES: ModuleDefinition[] = [
	{ id: 'overview', title: 'Overview', href: '/', icon: 'home', group: 'operate', description: 'Live status of tasks, approvals, brain, and the :99 desktop.', requires: ['tasks'], milestone: 'poc' },
	{ id: 'tasks', title: 'Tasks', href: '/tasks', icon: 'tasks', group: 'operate', description: 'Submit goals, approve Tier C steps, replay audits, roll back.', requires: ['tasks', 'approval', 'rollback', 'export'], milestone: 'm1', badge: 'approvals' },
	{ id: 'display', title: 'Live desktop', href: '/display', icon: 'monitor', group: 'operate', description: 'Watch and drive the isolated :99 virtual display.', requires: ['stream_mjpeg', 'gui_actions'], milestone: 'poc' },
	{ id: 'changes', title: '/etc history', href: '/changes', icon: 'branch', group: 'operate', description: 'ula-etc-snapshot commits, diffs and rollbacks.', requires: ['etc_history'], milestone: 'm2' },
	{ id: 'recipes', title: 'Recipes & fleet', href: '/recipes', icon: 'package', group: 'operate', description: 'AI-free reproduce.sh / reproduce.ps1 for fleet cloning.', requires: ['recipes'], milestone: 'm2' },

	{ id: 'brain', title: 'Brain', href: '/brain', icon: 'cpu', group: 'configure', description: 'LLM backends, failover chain, quota windows and OAuth.', requires: ['brain'], milestone: 'm1', badge: 'paused' },
	{ id: 'vault', title: 'Vault & DLP', href: '/vault', icon: 'key', group: 'configure', description: 'Write-only secrets and the 5-layer leak shield.', requires: ['vault'], milestone: 'm1' },
	{ id: 'policy', title: 'Policy', href: '/policy', icon: 'shield', group: 'configure', description: 'Approval gate and operator preferences.', requires: ['prefs'], milestone: 'm1' },

	{ id: 'helpers', title: 'Helpers', href: '/helpers', icon: 'wrench', group: 'system', description: 'Tier A / B / C toolbelt, privileges and confinement.', requires: ['helpers_inventory'], milestone: 'm3' },
	{ id: 'facts', title: 'Fact cache', href: '/facts', icon: 'database', group: 'system', description: 'Deterministic hardware/OS facts fed to the prompt.', requires: ['tasks'], milestone: 'poc' },
	{ id: 'doctor', title: 'Doctor', href: '/doctor', icon: 'stethoscope', group: 'system', description: 'ula doctor pre-flight health & security checks.', requires: ['doctor'], milestone: 'm5' },
	{ id: 'platform', title: 'Platform', href: '/platform', icon: 'server', group: 'system', description: 'Platform Abstraction Layer backends for this host.', requires: ['platform'], milestone: 'm4' }
];

export const moduleById = (id: string): ModuleDefinition => {
	const m = MODULES.find((x) => x.id === id);
	if (!m) throw new Error(`unknown module ${id}`);
	return m;
};
