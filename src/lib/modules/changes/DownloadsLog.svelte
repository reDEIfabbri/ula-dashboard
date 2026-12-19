<script lang="ts">
	import type { FetchLogEntry, UlaApi } from '../../api/index.ts';
	import { filterDownloads, urlFile, urlHost } from '../../domain/downloads.ts';
	import { stateMeta } from '../../domain/task-states.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import Button from '../../ui/Button.svelte';
	import EmptyState from '../../ui/EmptyState.svelte';
	import Icon from '../../ui/Icon.svelte';
	import SecretText from '../tasks/SecretText.svelte';
	import { relativeTime } from '../../util/format.ts';

	let { source }: { source: UlaApi } = $props();

	const PAGE = 50;
	let entries = $state<FetchLogEntry[] | null>(null);
	let error = $state<string | null>(null);
	let q = $state('');
	let shown = $state(PAGE);

	async function load() {
		try {
			entries = await source.fetch.log();
			error = null;
		} catch (err) {
			error = err instanceof Error ? err.message : String(err);
		}
	}

	// The log is not in the SSE snapshot: load it when the card opens, and again whenever a
	// task reaches a final state (it may have downloaded something).
	const finished = $derived(daemon.tasks.filter((t) => stateMeta(t.state).terminal).length);
	$effect(() => {
		void finished;
		void load();
	});

	const filtered = $derived(filterDownloads(entries ?? [], q));
	const visible = $derived(filtered.slice(0, shown));
	const taskIds = $derived(new Set(daemon.tasks.map((t) => t.id)));
</script>

{#if error && !entries}
	<p class="error" role="alert">Could not load the download log: {error}</p>
{:else if entries === null}
	<p class="muted" aria-busy="true">Loading downloads…</p>
{:else if entries.length === 0}
	<EmptyState icon="download" title="Nothing downloaded yet">Files the AI fetches with <code>ula-fetch</code> are listed here with their SHA-256 and task.</EmptyState>
{:else}
	<div class="toolbar">
		<div class="search">
			<Icon name="search" size={15} />
			<input id="dl-filter" type="search" bind:value={q} oninput={() => (shown = PAGE)} placeholder="Filter by URL, SHA-256 or task" aria-label="Filter downloads" spellcheck="false" />
		</div>
		<span class="muted small" role="status">{filtered.length === entries.length ? `${entries.length} downloads` : `${filtered.length} of ${entries.length}`}</span>
	</div>
	<ol class="downloads" aria-label="ula-fetch downloads, newest first">
		{#each visible as e, i (`${e.sha256}-${e.time}-${i}`)}
			<li>
				<div class="what">
					<strong class="file mono">{urlFile(e.url)}</strong>
					<span class="muted small">from <span class="mono">{urlHost(e.url)}</span></span>
				</div>
				<div class="url mono small"><SecretText text={e.url} /></div>
				<div class="meta small">
					<time datetime={e.time} title={new Date(e.time).toLocaleString()}>{relativeTime(e.time)}</time>
					{#if e.task}
						{#if taskIds.has(e.task)}
							<a class="mono" href="/tasks?id={encodeURIComponent(e.task)}"><span class="visually-hidden">Open task{' '}</span>{e.task} <span aria-hidden="true">→</span></a>
						{:else}
							<span class="mono" title="This task is no longer in ulad's task list">{e.task}</span>
						{/if}
					{:else}
						<span class="muted" title="Recorded before ulad kept task ids">task not recorded</span>
					{/if}
					<code class="sha" title="SHA-256 {e.sha256}"><span class="visually-hidden">SHA-256{' '}</span>{e.sha256.slice(0, 12)}…</code>
				</div>
			</li>
		{:else}
			<li class="muted">No download matches “{q}”.</li>
		{/each}
	</ol>
	{#if filtered.length > shown}
		<div class="more">
			<Button variant="ghost" size="sm" onclick={() => (shown += PAGE)}>Show {Math.min(PAGE, filtered.length - shown)} more</Button>
		</div>
	{/if}
	{#if error}<p class="error small" role="alert">Refresh failed: {error}. Showing the last loaded list.</p>{/if}
{/if}

<style>
	.toolbar {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin-bottom: var(--space-3);
	}
	/* same pattern as the Tasks page filter */
	.search {
		flex: 1;
		min-width: 0;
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
		min-width: 0;
		border: 0;
		background: transparent;
		color: var(--fg);
		font: var(--text-body);
	}
	.search input:focus-visible {
		outline: none;
	}
	.search:focus-within {
		border-color: var(--accent);
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}
	.downloads {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
	}
	.downloads li {
		display: grid;
		gap: 2px;
		padding: var(--space-2) var(--space-3);
		border-left: 2px solid color-mix(in srgb, var(--accent) 50%, transparent);
		background: var(--bg-raised);
	}
	.what {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: var(--space-1) var(--space-2);
	}
	.file {
		font-size: 13px;
		overflow-wrap: anywhere;
	}
	.url {
		color: var(--fg-muted);
		overflow-wrap: anywhere;
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-1) var(--space-3);
		color: var(--fg-muted);
	}
	.sha {
		color: var(--fg-subtle);
		font-size: 11.5px;
	}
	.small {
		font-size: 12px;
	}
	.more {
		margin-top: var(--space-3);
	}
	.error {
		color: var(--danger);
		font: var(--text-caption);
	}
</style>
