<script lang="ts">
	import { daemon } from '../../stores/daemon.svelte.ts';
	import Card from '../../ui/Card.svelte';
	import EmptyState from '../../ui/EmptyState.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';

	const facts = $derived(Object.entries(daemon.snapshot?.facts ?? {}).sort(([a], [b]) => a.localeCompare(b)));

	const TIERS = [
		{ file: 'hw_static.kv', title: 'Static hardware', body: 'PCI/USB IDs, CPU, RAM, firmware. Built from /proc and /sys at boot; never changes mid-task.' },
		{ file: 'os_state.kv', title: 'OS state', body: 'Kernel, distro, init system, package manager. Refreshed after Tier C changes.' },
		{ file: 'prefs_and_quirks.kv', title: 'Preferences & quirks', body: 'Operator prefs, vault handle names (never values), learned hardware quirks.' },
		{ file: 'fs_map.kv', title: 'Filesystem map', body: 'Non-AI `ula-fs map --kv` overview of relevant config trees.' }
	];
</script>

<PageHeader
	title="Fact cache"
	description="Deterministic, LLM-immune facts that open every prompt, so the agent spends zero turns rediscovering your machine."
/>

<div class="grid-2">
	<Card title="Current facts" subtitle="As injected into prompt block 2 (DLP-scrubbed)" padded={false}>
		{#if facts.length}
			<dl class="facts">
				{#each facts as [k, v] (k)}
					<dt class="mono">{k}</dt>
					<dd class="mono">{v}</dd>
				{/each}
			</dl>
		{:else}
			<EmptyState icon="database" title="No facts yet">ulad builds the cache on startup.</EmptyState>
		{/if}
	</Card>

	<Card title="Three-tier cache" subtitle="/var/lib/ula/context/ · 0640 ulad:ula-net">
		<ol class="tiers">
			{#each TIERS as t (t.file)}
				<li>
					<code>{t.file}</code>
					<strong>{t.title}</strong>
					<p class="muted">{t.body}</p>
				</li>
			{/each}
		</ol>
	</Card>
</div>

<style>
	.facts {
		display: grid;
		grid-template-columns: max-content 1fr;
		margin: 0;
	}
	dt,
	dd {
		margin: 0;
		padding: var(--space-3) var(--space-4);
		border-bottom: 1px solid var(--border);
		font-size: 12.5px;
	}
	dt {
		color: var(--accent-text);
		font-weight: 600;
	}
	dd {
		word-break: break-word;
	}
	.tiers {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: var(--space-4);
	}
	.tiers li {
		display: grid;
		gap: 2px;
	}
	.tiers code {
		color: var(--accent-2);
		font-size: 12px;
	}
	.tiers strong {
		font: var(--text-label);
	}
	.tiers p {
		font: var(--text-caption);
	}
</style>
