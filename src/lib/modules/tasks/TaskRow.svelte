<script lang="ts">
	import type { TaskSnapshot } from '../../api/index.ts';
	import StatePill from '../../ui/StatePill.svelte';
	import SecretText from './SecretText.svelte';

	let { task, selected = false, onselect }: { task: TaskSnapshot; selected?: boolean; onselect?: () => void } = $props();
</script>

<a
	class="task-row"
	class:selected
	href="/tasks?id={encodeURIComponent(task.id)}"
	aria-current={selected ? 'true' : undefined}
	onclick={(e) => {
		if (onselect) {
			e.preventDefault();
			onselect();
		}
	}}
>
	<div class="top">
		<span class="mono id">{task.id}</span>
		<StatePill state={task.state} />
	</div>
	<div class="goal"><SecretText text={task.goal} /></div>
	<div class="meta">
		<span class="mono">{task.backend}</span>
		<span>step {task.step}</span>
		{#if task.last_tool}<span class="mono">{task.last_tool}</span>{/if}
	</div>
</a>

<style>
	.task-row {
		display: grid;
		gap: 6px;
		padding: var(--space-3) var(--space-4);
		border: 1px solid transparent;
		border-left: 3px solid transparent;
		color: var(--fg);
		text-decoration: none;
	}
	.task-row:hover {
		background: var(--bg-hover);
		text-decoration: none;
	}
	.task-row:focus-visible {
		outline-offset: -2px;
	}
	.selected {
		background: linear-gradient(90deg, var(--accent-soft), var(--bg-raised) 60%);
		border-color: var(--border);
		border-left-color: var(--accent);
	}
	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--space-2);
	}
	.id {
		font-size: 12px;
		color: var(--fg-subtle);
	}
	.goal {
		font: var(--text-body);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.meta {
		display: flex;
		gap: var(--space-3);
		font: var(--text-caption);
		color: var(--fg-subtle);
	}
	.meta .mono {
		font-size: 11.5px;
	}
	@media (forced-colors: active) {
		.selected {
			border: 2px solid Highlight;
		}
	}
</style>
