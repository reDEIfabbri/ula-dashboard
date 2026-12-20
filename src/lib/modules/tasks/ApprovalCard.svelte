<script lang="ts">
	import { api, type TaskSnapshot } from '../../api/index.ts';
	import { parseApprovalRequest, reasonLabel, rollbackNote } from '../../domain/approval-request.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import { toasts } from '../../stores/toasts.svelte.ts';
	import Badge from '../../ui/Badge.svelte';
	import Button from '../../ui/Button.svelte';
	import TierBadge from '../../ui/TierBadge.svelte';
	import SecretText from './SecretText.svelte';

	let { task, showGoal = true }: { task: TaskSnapshot; showGoal?: boolean } = $props();
	let busy = $state<'allow' | 'deny' | null>(null);

	const req = $derived(parseApprovalRequest(task));
	const reason = $derived(reasonLabel(req.reason));
	const REASON_TONE = { always: 'warning', policy: 'neutral', requested: 'info' } as const;
	const reasonTone = $derived(REASON_TONE[req.reason as keyof typeof REASON_TONE] ?? 'neutral');
	const helper = $derived(req.helper);
	const report = $derived(req.report);
	const note = $derived(rollbackNote(req.tool, req.command));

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
			{#if reason}<Badge tone={reasonTone} title={req.reasonFromUlad ? reason.title : `${reason.title} (inferred: this ulad does not report a reason)`}>{reason.text}</Badge>{/if}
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
		<div class="summary" aria-label={report.kind === 'etc-diff' ? 'Change summary' : 'Inspection summary'}>
			{#if report.kind === 'etc-diff' && (report.added || report.removed)}
				<p class="counts"><span class="added">+{report.added}</span><span class="removed">−{report.removed}</span><span class="muted">lines</span></p>
			{/if}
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
			{#if report.notes.length}
				<ul class="notes">
					{#each report.notes as n, i (i)}<li>{n}</li>{/each}
				</ul>
			{/if}
		</div>
		<details class="report" open>
			<summary>{report.kind === 'etc-diff' ? 'Proposed /etc change' : 'Inspection report'} <span class="muted">({report.lines.length} lines)</span></summary>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<pre class="report-body" tabindex="0" aria-label="{report.kind === 'etc-diff' ? 'Proposed /etc change' : 'Inspection report'} for {task.id} (scrolls)">{#each report.lines as l, i (i)}<span class="line {l.tone}"><SecretText text={l.text} /></span>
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
	.counts .added {
		color: var(--success);
	}
	.counts .removed {
		color: var(--danger);
	}
	.notes {
		margin: 0;
		padding-left: var(--space-4);
		font: var(--text-caption);
		color: var(--fg-muted);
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
	/* Diff: +/- prefixes stay visible, so meaning never rests on colour alone. */
	.line.added {
		color: var(--success);
		background: var(--success-soft);
	}
	.line.removed {
		color: var(--danger);
		background: var(--danger-soft);
	}
	.line.hunk {
		color: var(--accent-text);
	}
	.line.meta {
		color: var(--fg-subtle);
	}
</style>
