<script lang="ts">
	import { api } from '../../api/index.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import Button from '../../ui/Button.svelte';
	import Card from '../../ui/Card.svelte';
	import EmptyState from '../../ui/EmptyState.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';
	import StatePill from '../../ui/StatePill.svelte';
	import FeatureGate from '../FeatureGate.svelte';
	import SecretText from '../tasks/SecretText.svelte';
	import RecipeLibrary from './RecipeLibrary.svelte';

	const finished = $derived(daemon.tasks.filter((t) => t.state === 'done' || t.state === 'rolled_back'));
</script>

<PageHeader
	title="Recipes & fleet"
	description="Solve it once with the AI, then replay it on the other 19 machines with zero tokens. Secrets stay as handles and are resolved from each host's own vault."
/>

<div class="stack">
	<Card title="Export from finished tasks" subtitle="Available today: per-task bundle with reproduce.sh, audit.jsonl and terminal.cast">
		{#if finished.length}
			<ul class="list">
				{#each finished as t (t.id)}
					<li>
						<code class="id">{t.id}</code>
						<StatePill state={t.state} />
						<span class="goal"><SecretText text={t.goal} /></span>
						<Button size="sm" icon="download" href={api.tasks.exportUrl(t.id)}><span class="visually-hidden">Export {t.id} as{' '}</span>.tar.gz</Button>
					</li>
				{/each}
			</ul>
		{:else}
			<EmptyState icon="package" title="Nothing to export yet">Finished tasks show up here.</EmptyState>
		{/if}
	</Card>

	<Card title="Recipe library" subtitle="Curated, cross-platform reproduce.sh / reproduce.ps1">
		<FeatureGate feature="recipes" milestone="m2" compact>
			{#snippet children(source)}<RecipeLibrary {source} />{/snippet}
		</FeatureGate>
	</Card>
</div>

<style>
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
	}
	.list li {
		display: grid;
		grid-template-columns: auto auto minmax(0, 1fr) auto;
		gap: var(--space-3);
		align-items: center;
		padding: var(--space-2) 0;
		border-bottom: 1px solid var(--border);
	}
	.list li:last-child {
		border-bottom: 0;
	}
	@media (max-width: 640px) {
		.list li {
			grid-template-columns: 1fr auto;
		}
		.goal {
			grid-column: 1 / -1;
			white-space: normal;
		}
	}
	.id {
		font-size: 12px;
		color: var(--fg-subtle);
	}
	.goal {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
