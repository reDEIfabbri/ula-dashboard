<script lang="ts">
	import type { Recipe, UlaApi } from '../../api/index.ts';
	import Badge from '../../ui/Badge.svelte';
	import Button from '../../ui/Button.svelte';
	import Icon from '../../ui/Icon.svelte';
	import { relativeTime } from '../../util/format.ts';

	let { source }: { source: UlaApi } = $props();
	let recipes = $state<Recipe[]>([]);
	$effect(() => {
		source.recipes.list().then((r) => (recipes = r), () => {});
	});
</script>

<div class="cards">
	{#each recipes as r (r.task_id + r.format)}
		<article class="recipe frame" aria-labelledby="rcp-{r.task_id}-{r.format}">
			<div class="row">
				<Badge mono tone={r.format === 'ps1' ? 'info' : 'success'}>reproduce.{r.format}</Badge>
				<span class="muted small">{relativeTime(r.created_at)}</span>
			</div>
			<h3 id="rcp-{r.task_id}-{r.format}">{r.title}</h3>
			<div class="muted small">
				{r.steps} mutating step(s) · targets {r.target_platforms.join(', ')}
			</div>
			{#if r.secret_handles.length}
				<ul class="row handles" aria-label="Vault handles used">
					{#each r.secret_handles as s (s)}<li><Badge tone="accent" mono><Icon name="lock" size={11} />{s}</Badge></li>{/each}
				</ul>
			{/if}
			<div class="row actions">
				<Button size="sm" icon="download" href={source.recipes.downloadUrl(r.task_id, r.format)}>Download<span class="visually-hidden">{' '}reproduce.{r.format} for {r.title}</span></Button>
				<Button size="sm" variant="ghost" href="/tasks?id={encodeURIComponent(r.task_id)}">Source task<span class="visually-hidden">{' '}{r.task_id}</span></Button>
			</div>
		</article>
	{/each}
</div>

<style>
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
		gap: var(--space-3);
	}
	.recipe {
		--cut: var(--cut-md);
		--frame-bg: var(--bg-raised);
		display: grid;
		gap: var(--space-2);
		padding: var(--space-4);
	}
	h3 {
		font: var(--text-heading);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.handles {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.small {
		font: var(--text-caption);
	}
	.actions {
		margin-top: var(--space-1);
	}
</style>
