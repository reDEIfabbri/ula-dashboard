<script lang="ts">
	import { api, type TaskDetail, type TaskSnapshot } from '../../api/index.ts';
	import { findHelper } from '../../domain/helpers.ts';
	import { stateMeta } from '../../domain/task-states.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import { toasts } from '../../stores/toasts.svelte.ts';
	import Button from '../../ui/Button.svelte';
	import CodeBlock from '../../ui/CodeBlock.svelte';
	import ConfirmDialog from '../../ui/ConfirmDialog.svelte';
	import EmptyState from '../../ui/EmptyState.svelte';
	import Icon from '../../ui/Icon.svelte';
	import StatePill from '../../ui/StatePill.svelte';
	import Tabs from '../../ui/Tabs.svelte';
	import TierBadge from '../../ui/TierBadge.svelte';
	import { clockTime, duration, relativeTime } from '../../util/format.ts';
	import ApprovalCard from './ApprovalCard.svelte';
	import SecretText from './SecretText.svelte';

	let { task }: { task: TaskSnapshot } = $props();

	let detail = $state<TaskDetail | null>(null);
	let loadError = $state('');
	let tab = $state('timeline');
	let confirmRollback = $state(false);

	// Re-fetch whenever the task advances (step/state), not on every poll.
	const version = $derived(`${task.id}:${task.step}:${task.state}`);
	$effect(() => {
		void version;
		const id = task.id;
		api.tasks.detail(id).then(
			(d) => {
				if (d.task.id === id) {
					detail = d;
					loadError = '';
				}
			},
			(err) => (loadError = err instanceof Error ? err.message : String(err))
		);
	});

	const steps = $derived(detail?.steps ?? []);
	const meta = $derived(stateMeta(task.state));

	async function rollback() {
		await toasts.run('Rollback', () => api.tasks.rollback(task.id), `Rolled back ${task.id}`);
		await daemon.refresh();
	}
</script>

<section class="detail" aria-label="Task {task.id}">
	<header>
		<div class="row">
			<span class="mono id">{task.id}</span>
			<StatePill state={task.state} />
			<span class="muted small mono">{task.backend}</span>
		</div>
		<h2><SecretText text={task.goal} /></h2>
		<p class="muted small">{meta.description}</p>
		<div class="row actions">
			{#if task.can_rollback}
				<Button variant="danger" size="sm" icon="undo" aria-haspopup="dialog" onclick={() => (confirmRollback = true)}>Roll back</Button>
			{/if}
			<Button size="sm" icon="download" href={api.tasks.exportUrl(task.id)}>Export bundle</Button>
		</div>
	</header>

	{#if task.pending_approval}
		<ApprovalCard {task} showGoal={false} />
	{/if}

	{#if task.state === 'paused_quota'}
		<div class="notice accent" role="note">
			<Icon name="pause" size={16} />
			<div>
				<strong>Paused on LLM quota.</strong>
				Checkpointed to disk; resumes automatically {task.paused_until ? `${relativeTime(task.paused_until)} (${clockTime(task.paused_until)})` : 'when the window resets'}.
				<a href="/brain">Review failover chain →</a>
			</div>
		</div>
	{/if}

	{#if task.summary}
		<div class="summary"><SecretText text={task.summary} /></div>
	{/if}

	<Tabs
		bind:active={tab}
		label="Task {task.id} detail"
		tabs={[
			{ id: 'timeline', label: 'Timeline', count: steps.length },
			{ id: 'log', label: 'Session log' },
			{ id: 'reproduce', label: 'reproduce.sh' },
			...(detail?.panel_events ? [{ id: 'panel', label: ':99 panel events' }] : [])
		]}
	>
	{#snippet panel()}
	<div class="tab-body" aria-busy={!detail && !loadError}>
		{#if loadError}
			<EmptyState icon="alert" title="Couldn't load task detail">{loadError}</EmptyState>
		{:else if !detail}
			<div class="skeleton" role="status"><span class="visually-hidden">Loading task detail…</span></div>
		{:else if tab === 'timeline'}
			{#if steps.length === 0}
				<EmptyState icon="clock" title="No steps yet">The worker hasn't executed a helper for this task.</EmptyState>
			{:else}
				<ol class="timeline">
					{#each steps as s (s.step + s.ts)}
						{@const h = s.tool ? findHelper(daemon.helpers, s.tool) : undefined}
						<li class:fail={s.exit_code !== 0}>
							<span class="node" aria-hidden="true"></span>
							<div class="step-head">
								<span class="mono n">#{s.step}</span>
								{#if h}<TierBadge tier={h.tier} />{/if}
								<code class="tool">{s.tool ?? s.event}</code>
								<span class="rc" class:bad={s.exit_code !== 0} title="Exit code (0 ok · 1 op failure · 2 bad args · 3 policy violation · 4 backend unavailable)">rc={s.exit_code}<span class="visually-hidden">{s.exit_code === 0 ? ' (ok)' : ' (failed)'}</span></span>
								<span class="muted small">{duration(s.duration_ms)} · {clockTime(s.ts)}</span>
							</div>
							{#if s.args?.length}<code class="args"><SecretText text={s.args.join(' ')} /></code>{/if}
							{#if s.summary}<p class="step-sum"><SecretText text={s.summary} /></p>{/if}
							{#if s.snapshot_hash}<p class="muted small">snapshot <span class="mono">{s.snapshot_hash}</span></p>{/if}
						</li>
					{/each}
				</ol>
			{/if}
		{:else if tab === 'log'}
			<CodeBlock code={detail.session_log} label="session.log (DLP-scrubbed)" maxHeight="560px" />
		{:else if tab === 'reproduce'}
			<CodeBlock code={detail.reproduce_sh} label="reproduce.sh — AI-free replay, secrets stay as handles" maxHeight="560px" />
		{:else if tab === 'panel'}
			<CodeBlock code={detail.panel_events ?? ''} label="panel-events" />
		{/if}
	</div>
	{/snippet}
	</Tabs>
</section>

<ConfirmDialog bind:open={confirmRollback} title="Roll back {task.id}?" confirmLabel="Roll back" tone="danger" onconfirm={rollback}>
	<p>This restores <code>/etc</code> to the pre-task snapshot, removes firmware files the task installed, and restores Wi-Fi profiles from the root-only copy.</p>
	<p><strong>Package installs are not reverted.</strong> The rollback is recorded in the audit log.</p>
</ConfirmDialog>

<style>
	.detail {
		display: grid;
		gap: var(--space-4);
		align-content: start;
	}
	header {
		display: grid;
		gap: var(--space-2);
	}
	.id {
		font-size: 12px;
		color: var(--fg-subtle);
	}
	h2 {
		font: var(--text-title);
		font-family: var(--font-sans);
		font-weight: 600;
	}
	.small {
		font: var(--text-caption);
	}
	.actions {
		margin-top: var(--space-1);
	}
	.notice {
		display: flex;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		font: var(--text-caption);
	}
	.notice.accent {
		background: var(--accent-2-soft);
		color: var(--fg);
	}
	.notice :global(svg) {
		color: var(--accent-2);
		margin-top: 2px;
	}
	.summary {
		padding: var(--space-3) var(--space-4);
		background: var(--bg-raised);
		border-left: 3px solid var(--accent);
	}
	.skeleton {
		height: 220px;
		border-radius: var(--radius-md);
		background: linear-gradient(90deg, var(--bg-raised), var(--bg-hover), var(--bg-raised));
		background-size: 200% 100%;
		animation: shimmer 1.2s linear infinite;
	}
	@keyframes shimmer {
		to { background-position: -200% 0; }
	}
	.timeline {
		list-style: none;
		margin: 0;
		padding: 0 0 0 var(--space-5);
		position: relative;
	}
	.timeline::before {
		content: '';
		position: absolute;
		left: 6px;
		top: 6px;
		bottom: 6px;
		width: 2px;
		background: var(--border);
	}
	.timeline li {
		position: relative;
		display: grid;
		gap: 4px;
		padding: var(--space-2) 0 var(--space-4);
	}
	.node {
		position: absolute;
		left: calc(-1 * var(--space-5) + 1px);
		top: 13px;
		width: 12px;
		height: 12px;
		transform: rotate(45deg);
		background: var(--bg-surface);
		border: 2px solid var(--success);
	}
	li.fail .node {
		border-color: var(--danger);
	}
	.step-head {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		flex-wrap: wrap;
	}
	.n {
		font-size: 11.5px;
		color: var(--fg-subtle);
	}
	.tool {
		color: var(--fg);
		font-weight: 600;
	}
	.rc {
		font: var(--text-caption);
		font-family: var(--font-mono);
		color: var(--success);
	}
	.rc.bad {
		color: var(--danger);
	}
	.args {
		color: var(--fg-muted);
		word-break: break-word;
	}
	.step-sum {
		font: var(--text-caption);
		color: var(--fg);
	}
</style>
