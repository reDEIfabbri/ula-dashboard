import type { TaskState } from '../api/types.ts';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'accent';

export interface StateMeta {
	label: string;
	tone: Tone;
	terminal: boolean;
	/** shown as a pulsing dot */
	live?: boolean;
	description: string;
}

export const TASK_STATES: Record<TaskState, StateMeta> = {
	queued: { label: 'Queued', tone: 'neutral', terminal: false, description: 'Waiting for the worker.' },
	running: { label: 'Running', tone: 'info', terminal: false, live: true, description: 'Worker is executing helper steps.' },
	awaiting_approval: { label: 'Needs approval', tone: 'warning', terminal: false, live: true, description: 'A Tier C mutation is paused for operator approval.' },
	paused_quota: { label: 'Paused · quota', tone: 'accent', terminal: false, description: 'LLM quota window exhausted; checkpointed and will auto-resume.' },
	done: { label: 'Done', tone: 'success', terminal: true, description: 'Task finished; reproduce.sh compiled.' },
	failed: { label: 'Failed', tone: 'danger', terminal: true, description: 'Task stopped on an error.' },
	denied: { label: 'Denied', tone: 'danger', terminal: true, description: 'Operator denied the pending Tier C command.' },
	rolled_back: { label: 'Rolled back', tone: 'neutral', terminal: true, description: 'Restored to the pre-task snapshot: /etc, installed firmware and Wi-Fi profiles. Packages stay installed.' },
	interrupted: { label: 'Interrupted', tone: 'warning', terminal: true, description: 'ulad restarted mid-task; state recovered from the store.' }
};

export function stateMeta(state: string): StateMeta {
	return (TASK_STATES as Record<string, StateMeta>)[state] ?? {
		label: state, tone: 'neutral', terminal: false, description: 'Unknown state reported by ulad.'
	};
}
