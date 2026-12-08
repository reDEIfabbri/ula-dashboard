<script lang="ts">
	import type { DlpStatus, UlaApi } from '../../api/index.ts';
	import { relativeTime } from '../../util/format.ts';

	let { source }: { source: UlaApi } = $props();
	let dlp = $state<DlpStatus | null>(null);
	$effect(() => {
		source.vault.dlp().then((d) => (dlp = d), () => {});
	});
</script>

{#if dlp}
	<dl class="stats">
		<div><dt>needles in automaton</dt><dd>{dlp.needles}</dd></div>
		<div><dt>redactions / 24h</dt><dd>{dlp.redactions_24h}</dd></div>
		<div><dt>last SIGHUP reload</dt><dd>{relativeTime(dlp.last_reload)}</dd></div>
	</dl>
	<ol class="layers">
		{#each dlp.layers as l (l.id)}
			<li class:off={!l.active}>
				<span class="id mono" aria-hidden="true">{l.id}</span>
				<div>
					<strong><span class="visually-hidden">Layer {l.id}:{' '}</span>{l.title}</strong>
					<span class="state">{l.active ? 'Active' : 'Inactive'}</span>
					<p class="muted">{l.detail}</p>
				</div>
			</li>
		{/each}
	</ol>
{/if}

<style>
	.stats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
		gap: var(--space-2);
		margin: 0 0 var(--space-4);
	}
	.stats div {
		display: flex;
		flex-direction: column;
		padding: var(--space-3);
		border-left: 2px solid var(--accent-2);
		background: var(--bg-raised);
	}
	.stats dd {
		order: -1;
		margin: 0;
		font: 700 20px/26px var(--font-display);
	}
	.stats dt {
		font: var(--text-caption);
		color: var(--fg-subtle);
	}
	.state {
		margin-left: var(--space-2);
		font: var(--text-badge);
		font-size: 10.5px;
		text-transform: uppercase;
		color: var(--success);
	}
	.off .state {
		color: var(--danger);
	}
	.layers {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: var(--space-2);
	}
	li {
		display: flex;
		gap: var(--space-3);
		align-items: flex-start;
	}
	.id {
		flex-shrink: 0;
		width: 30px;
		height: 30px;
		display: grid;
		place-items: center;
		border: 1px solid color-mix(in srgb, var(--success) 45%, transparent);
		background: var(--success-soft);
		color: var(--success);
		font-size: 11px;
		font-weight: 600;
	}
	.off .id {
		border-color: color-mix(in srgb, var(--danger) 45%, transparent);
		background: var(--danger-soft);
		color: var(--danger);
	}
	strong {
		font: var(--text-label);
	}
	p {
		font: var(--text-caption);
	}
</style>
