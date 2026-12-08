/** Delivery phases from plans/POC_PLAN.md + plans/MVP_PLAN.md. */
export type MilestoneId = 'poc' | 'm1' | 'm2' | 'm3' | 'm4' | 'm5' | 'phase3';

export interface Milestone {
	id: MilestoneId;
	label: string;
	title: string;
	done: boolean;
}

export const MILESTONES: Record<MilestoneId, Milestone> = {
	poc: { id: 'poc', label: 'POC', title: 'Phase 1 Linux vertical slice', done: true },
	m1: { id: 'm1', label: 'M1', title: 'Control plane, auth, persistence, quota sleep & rollback', done: true },
	m2: { id: 'm2', label: 'M2', title: 'Remaining Tier C helpers & full replay', done: false },
	m3: { id: 'm3', label: 'M3', title: 'Remaining 14 Tier B helpers', done: false },
	m4: { id: 'm4', label: 'M4', title: 'FreeBSD & OpenBSD PAL', done: false },
	m5: { id: 'm5', label: 'M5', title: 'ula doctor, native packages & ISOs', done: false },
	phase3: { id: 'phase3', label: 'P3', title: 'macOS / Windows PAL, AT-SPI2, OCR, SoM vision', done: false }
};
