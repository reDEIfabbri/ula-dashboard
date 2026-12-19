<script lang="ts">
	import { api, type TaskSnapshot } from '../../api/index.ts';
	import { parseApprovalRequest, rollbackNote } from '../../domain/approval-request.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import { toasts } from '../../stores/toasts.svelte.ts';
	import Badge from '../../ui/Badge.svelte';
	import Button from '../../ui/Button.svelte';
	import TierBadge from '../../ui/TierBadge.svelte';
	import SecretText from './SecretText.svelte';

	let { task, showGoal = true }: { task: TaskSnapshot; showGoal?: boolean } = $props();
	let busy = $state<'allow' | 'deny' | null>(null);

	const req = $derived(parseApprovalRequest(task.pending_command));
	const helper = $derived(req.helper);
	const report = $derived(req.report);
	const note = $derived(rollbackNote(req.tool));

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
			{#if helper?.alwaysApprove}<Badge tone="warning" title="ulad asks for this helper under every approval policy, including auto">Always requires approval</Badge>{/if}
			<span class="flag" aria-hidden="true">Authorization required</span>
		</div>
	</div>
	{#if showGoal}<p class="goal"><SecretText text={task.goal} /></p>{/if}
	{#if req.command}
		<pre class="cmd"><SecretText text={req.command} /></pre>
	{/if}
	{#if helper}
		<p class="muted why">{helper.title}. Runs as {helper.privilege}.{#if note}{' '}{note}{/if}</p>
	{/if}

	{#if report}
		<div class="summary" aria-label="Inspection summary">
			{#if report.blocks || report.scripts}
				<p class="counts">
					{#if report.blocks}<span class="danger">{report.blocks} blocked {report.blocks === 1 ? 'item' : 'items'}</span>{/if}
					{#if report.scripts}<span class="warning">{report.scripts} install {report.scripts === 1 ? 'script runs' : 'scripts run'} as root</span>{/if}
				</p>
			{/if}
			<dl>
				{#each report.facts as f, i (i)}
					<dt>{f.tag}</dt>
					<dd class:warn={f.warn}><SecretText text={f.value} /></dd>
				{/each}
			</dl>
		</div>
		<details class="report" open>
			<summary>Inspection report <span class="muted">({report.lines.length} lines)</span></summary>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<pre class="report-body" tabindex="0" aria-label="Inspection report for {task.id} (scrolls)">{#each report.lines as l, i (i)}<span class="line {l.tone}"><SecretText text={l.text} /></span>
{/each}</pre>
		</details>
	{/if}

	<div class="row actions" class:sticky={report !== undefined}>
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
	/* Long reports: keep Approve/Deny reachable without scrolling past the report. */
	.actions.sticky {
		position: sticky;
		bottom: 0;
		z-index: 1;
		padding: var(--space-2) 0;
		background: var(--bg-raised);
		border-top: 1px solid var(--border);
	}
	.summary {
		display: grid;
		gap: var(--space-2);
	}
	.counts {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
		margin: 0;
		font: var(--text-caption);
		font-weight: 600;
	}
	.counts .danger {
		color: var(--danger);
	}
	.counts .warning {
		color: var(--warning);
	}
	.summary dl {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		gap: 2px var(--space-3);
		margin: 0;
		font: var(--text-caption);
	}
	.summary dt {
		font-family: var(--font-mono, monospace);
		color: var(--fg-subtle);
	}
	.summary dd {
		margin: 0;
		font-family: var(--font-mono, monospace);
		overflow-wrap: anywhere;
	}
	.summary dd.warn {
		color: var(--warning);
		font-weight: 600;
	}
	.report summary {
		cursor: pointer;
		font: var(--text-caption);
		font-weight: 600;
	}
	.report-body {
		margin: var(--space-2) 0 0;
		max-height: 50vh;
		overflow: auto;
		padding: var(--space-2) var(--space-3);
		background: var(--bg-sunken);
		border: 1px solid var(--border);
		font-size: 12px;
		white-space: pre-wrap;
		word-break: break-word;
	}
	.report-body:focus-visible {
		outline-offset: -2px;
	}
	.line.danger {
		color: var(--danger);
		background: var(--danger-soft);
		font-weight: 600;
	}
	.line.warning {
		color: var(--warning);
		background: var(--warning-soft);
		font-weight: 600;
	}
</style>
