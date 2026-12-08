<script lang="ts">
	import type { EtcCommit, UlaApi } from '../../api/index.ts';
	import Badge from '../../ui/Badge.svelte';
	import CodeBlock from '../../ui/CodeBlock.svelte';
	import EmptyState from '../../ui/EmptyState.svelte';
	import { relativeTime } from '../../util/format.ts';

	let { source }: { source: UlaApi } = $props();
	let commits = $state<EtcCommit[]>([]);
	let selected = $state<string | null>(null);
	let diff = $state('');

	$effect(() => {
		source.etc.history().then((c) => {
			commits = c;
			selected ??= c[0]?.hash ?? null;
		}, () => {});
	});

	$effect(() => {
		const h = selected;
		if (!h) return;
		diff = '';
		source.etc.diff(h).then((d) => {
			if (selected === h) diff = d;
		}, () => {});
	});

	const KIND = { pre: 'neutral', post: 'info', rollback: 'warning', manual: 'accent' } as const;
</script>

{#if commits.length === 0}
	<EmptyState icon="branch" title="No /etc snapshots yet">ula-etc-snapshot records a pre/post commit around every Tier C change.</EmptyState>
{:else}
	<div class="split">
		<ol class="commits" aria-label="/etc snapshot commits">
			{#each commits as c (c.hash)}
				{@const active = selected === c.hash}
				<li class:active>
					<!-- The button selects the commit; the task link is a sibling (no interactive nesting). -->
					<button type="button" aria-pressed={active} aria-controls="etc-diff" onclick={() => (selected = c.hash)}>
						<span class="row">
							<code class="hash">{c.hash}</code>
							<Badge tone={KIND[c.kind]}>{c.kind}</Badge>
							<span class="muted small">{relativeTime(c.ts)}</span>
						</span>
						<span class="msg">{c.message}</span>
						{#if c.files.length}<span class="muted small mono">{c.files.length} file(s): {c.files.join(', ')}</span>{/if}
					</button>
					{#if c.task_id}
						<a class="task small mono" href="/tasks?id={encodeURIComponent(c.task_id)}">
							<span class="visually-hidden">Open source task{' '}</span>{c.task_id} <span aria-hidden="true">→</span>
						</a>
					{/if}
				</li>
			{/each}
		</ol>
		<div class="diff" id="etc-diff" aria-busy={!diff}>
			<CodeBlock code={diff || 'Loading diff…'} label="git show {selected ?? ''} (sanitized, secrets masked)" maxHeight="640px" />
		</div>
	</div>
{/if}

<style>
	.split {
		display: grid;
		grid-template-columns: minmax(280px, 380px) 1fr;
		gap: var(--space-4);
		align-items: start;
	}
	.commits {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: var(--space-2);
	}
	li {
		display: grid;
		border: 1px solid var(--border);
		border-left: 3px solid var(--border-strong);
		background: var(--bg-surface);
	}
	li:hover {
		border-color: var(--border-strong);
	}
	li.active {
		border-color: var(--accent);
		background: linear-gradient(90deg, var(--accent-soft), var(--bg-surface) 70%);
	}
	button {
		width: 100%;
		display: grid;
		gap: 4px;
		text-align: left;
		padding: var(--space-3);
		border: 0;
		background: none;
		color: var(--fg);
		font: inherit;
		cursor: pointer;
	}
	button:focus-visible {
		outline-offset: -2px;
	}
	.task {
		display: inline-flex;
		align-items: center;
		min-height: 28px;
		justify-self: start;
		margin: 0 var(--space-3) var(--space-3);
	}
	.hash {
		color: var(--accent-text);
	}
	.msg {
		font: var(--text-body);
	}
	.small {
		font: var(--text-caption);
		font-size: 11.5px;
	}
	@media (max-width: 1000px) {
		.split {
			grid-template-columns: 1fr;
		}
	}
	@media (forced-colors: active) {
		li.active {
			border: 2px solid Highlight;
		}
	}
</style>
