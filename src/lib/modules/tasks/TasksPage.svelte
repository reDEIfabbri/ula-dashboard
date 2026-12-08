<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import EmptyState from '../../ui/EmptyState.svelte';
	import Icon from '../../ui/Icon.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';
	import Tabs from '../../ui/Tabs.svelte';
	import AskBox from './AskBox.svelte';
	import TaskDetailPanel from './TaskDetailPanel.svelte';
	import TaskRow from './TaskRow.svelte';

	const FILTERS = {
		all: () => true,
		active: (s: string) => ['queued', 'running', 'awaiting_approval', 'paused_quota'].includes(s),
		approval: (s: string) => s === 'awaiting_approval',
		finished: (s: string) => ['done', 'rolled_back'].includes(s),
		problems: (s: string) => ['failed', 'denied', 'interrupted'].includes(s)
	} as const;
	type Filter = keyof typeof FILTERS;

	let filter = $state<string>(page.url.searchParams.get('filter') ?? 'all');
	let query = $state('');

	const selectedId = $derived(page.url.searchParams.get('id'));
	const filtered = $derived(
		daemon.tasks.filter(
			(t) =>
				FILTERS[(filter as Filter) in FILTERS ? (filter as Filter) : 'all'](t.state) &&
				(!query || `${t.id} ${t.goal} ${t.last_tool ?? ''}`.toLowerCase().includes(query.toLowerCase()))
		)
	);
	const selected = $derived(daemon.tasks.find((t) => t.id === selectedId) ?? filtered[0]);
	const count = (f: Filter) => daemon.tasks.filter((t) => FILTERS[f](t.state)).length;

	function select(id: string) {
		void goto(`/tasks?id=${encodeURIComponent(id)}`, { replace: true, reset: false });
	}
</script>

<PageHeader title="Tasks" description="Every goal runs as UID ula inside ula-worker.slice. Tier C mutations stop for approval under the current policy." />

<AskBox compact />

<div class="split">
	<aside class="list" aria-label="Task list">
		<div class="search">
			<Icon name="search" size={15} />
			<input id="task-filter" type="search" placeholder="Filter by id, goal or tool" bind:value={query} aria-label="Filter tasks" />
		</div>
		<Tabs
			bind:active={filter}
			label="Task filters"
			tabs={[
				{ id: 'all', label: 'All', count: count('all') },
				{ id: 'active', label: 'Active', count: count('active') },
				{ id: 'approval', label: 'Approval', count: count('approval') },
				{ id: 'problems', label: 'Problems', count: count('problems') }
			]}
		>
			{#snippet panel()}
				<p class="visually-hidden" role="status">{filtered.length} task{filtered.length === 1 ? '' : 's'} shown</p>
				<div class="rows">
					{#each filtered as t (t.id)}
						<TaskRow task={t} selected={t.id === selected?.id} onselect={() => select(t.id)} />
					{:else}
						<EmptyState icon="tasks" title="No tasks match">Submit a goal above or clear the filter.</EmptyState>
					{/each}
				</div>
			{/snippet}
		</Tabs>
	</aside>

	<div class="pane">
		{#if selected}
			{#key selected.id}
				<TaskDetailPanel task={selected} />
			{/key}
		{:else}
			<EmptyState icon="tasks" title="No task selected">Pick a task to see its audit timeline, logs and reproduce.sh.</EmptyState>
		{/if}
	</div>
</div>

<style>
	.split {
		display: grid;
		grid-template-columns: minmax(300px, 380px) 1fr;
		gap: var(--space-5);
		margin-top: var(--space-5);
		align-items: start;
	}
	.list {
		position: sticky;
		top: calc(var(--topbar-height) + var(--space-4));
		display: grid;
		gap: var(--space-2);
		max-height: calc(100vh - var(--topbar-height) - var(--space-8));
		grid-template-rows: auto auto minmax(0, 1fr);
		padding: var(--space-3);
		border: 1px solid var(--border);
		border-top: 3px solid var(--accent);
		background: var(--bg-surface);
	}
	.list :global([role='tabpanel']) {
		min-height: 0;
		overflow-y: auto;
	}
	.rows {
		display: grid;
		gap: 2px;
		align-content: start;
	}
	.search {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: 0 var(--space-3);
		height: 36px;
		background: var(--bg-sunken);
		border: 1px solid var(--border-strong);
		color: var(--fg-subtle);
	}
	.search input {
		flex: 1;
		border: 0;
		background: transparent;
		color: var(--fg);
		font: var(--text-body);
	}
	.search input:focus-visible {
		outline: none;
	}
	/* the wrapper shows focus for the borderless input */
	.search:focus-within {
		border-color: var(--accent);
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}
	.pane {
		min-width: 0;
		padding: var(--space-5);
		border: 1px solid var(--border);
		background: var(--bg-surface);
	}
	@media (max-width: 1100px) {
		.split {
			grid-template-columns: 1fr;
		}
		.list {
			position: static;
			max-height: 420px;
		}
	}
</style>
