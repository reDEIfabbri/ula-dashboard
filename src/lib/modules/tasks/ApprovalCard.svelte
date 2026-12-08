<script lang="ts">
	import { api, type TaskSnapshot } from '../../api/index.ts';
	import { helperByName } from '../../domain/helpers.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import { toasts } from '../../stores/toasts.svelte.ts';
	import Button from '../../ui/Button.svelte';
	import TierBadge from '../../ui/TierBadge.svelte';
	import SecretText from './SecretText.svelte';

	let { task, showGoal = true }: { task: TaskSnapshot; showGoal?: boolean } = $props();
	let busy = $state<'allow' | 'deny' | null>(null);

	const helper = $derived(helperByName((task.pending_command ?? '').split(/\s+/)[0]?.split('/').at(-1) ?? ''));

	async function decide(allow: boolean) {
		busy = allow ? 'allow' : 'deny';
		await toasts.run(allow ? 'Approve' : 'Deny', () => api.tasks.approve(task.id, allow), allow ? `Approved ${task.id}` : `Denied ${task.id}`);
		busy = null;
		await daemon.refresh();
	}
</script>

<article class="approval" aria-label="Approval request for {task.id}">
	<div class="head">
		<div class="row">
			{#if helper}<TierBadge tier={helper.tier} />{/if}
			<a class="mono id" href="/tasks?id={encodeURIComponent(task.id)}">{task.id}</a>
			<span class="muted step">step {task.step}</span>
			<span class="flag" aria-hidden="true">Authorization required</span>
		</div>
	</div>
	{#if showGoal}<p class="goal"><SecretText text={task.goal} /></p>{/if}
	{#if task.pending_command}
		<pre class="cmd"><SecretText text={task.pending_command} /></pre>
	{/if}
	{#if helper}
		<p class="muted why">{helper.title}. Runs as {helper.privilege}; a pre/post <code>/etc</code> snapshot is taken for rollback.</p>
	{/if}
	<div class="row actions">
		<Button variant="success" size="sm" icon="check" loading={busy === 'allow'} disabled={busy !== null} onclick={() => decide(true)}>Approve<span class="visually-hidden">{' '}{task.id}</span></Button>
		<Button variant="danger" size="sm" icon="x" loading={busy === 'deny'} disabled={busy !== null} onclick={() => decide(false)}>Deny<span class="visually-hidden">{' '}{task.id}</span></Button>
	</div>
</article>

<style>
	.approval {
		position: relative;
		display: grid;
		gap: var(--space-2);
		padding: var(--space-4) var(--space-4) var(--space-4) calc(var(--space-4) + 8px);
		border: 1px solid color-mix(in srgb, var(--warning) 45%, var(--border));
		background: linear-gradient(90deg, var(--warning-soft), transparent 70%);
	}
	/* hazard rail: Tier C = root-level change */
	.approval::before {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		width: 6px;
		background: var(--hazard);
	}
	.flag {
		margin-left: auto;
		font: var(--text-label);
		font-size: 10.5px;
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
		color: var(--warning);
	}
	.id {
		font-size: 12px;
		color: var(--fg);
	}
	.step {
		font: var(--text-caption);
	}
	.goal {
		font: var(--text-body);
	}
	.cmd {
		margin: 0;
		padding: var(--space-2) var(--space-3);
		background: var(--bg-sunken);
		border: 1px solid var(--border);
		white-space: pre-wrap;
		word-break: break-word;
	}
	.why {
		font: var(--text-caption);
	}
	.actions {
		margin-top: var(--space-1);
	}
</style>
