<script lang="ts">
	import { policyLabel, resolvePolicy } from '../../domain/approval.ts';
	import { plannedHelpers } from '../../domain/helpers.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import Badge from '../../ui/Badge.svelte';
	import Button from '../../ui/Button.svelte';
	import Card from '../../ui/Card.svelte';
	import EmptyState from '../../ui/EmptyState.svelte';
	import Kpi from '../../ui/Kpi.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';
	import DisplayViewport from '../display/DisplayViewport.svelte';
	import ApprovalCard from '../tasks/ApprovalCard.svelte';
	import AskBox from '../tasks/AskBox.svelte';
	import TaskRow from '../tasks/TaskRow.svelte';

	const s = $derived(daemon.snapshot);
	const done = $derived(daemon.tasks.filter((t) => t.state === 'done').length);
	const problems = $derived(daemon.tasks.filter((t) => ['failed', 'interrupted'].includes(t.state)).length);
	const tiers = $derived.by(() => {
		const catalog = daemon.helpers;
		if (!catalog) return [];
		const planned = plannedHelpers(catalog);
		return (['A', 'B', 'C'] as const).map((tier) => {
			const built = catalog.helpers.filter((h) => h.tier === tier).length;
			return { tier, built, total: built + planned.filter((h) => h.tier === tier).length };
		});
	});
	const policy = $derived(policyLabel(resolvePolicy(s?.prefs.approval_policy)));
</script>

<PageHeader title="Overview" description="What the agent is doing on this machine right now, and what needs you." />

<div class="stack">
	<AskBox />

	<div class="grid-kpi">
		<Kpi icon="play" label="Running" value={daemon.running.length} tone="info" href="/tasks?filter=active" />
		<Kpi icon="alert" label="Needs approval" value={daemon.pendingApprovals.length} tone={daemon.pendingApprovals.length ? 'warning' : 'neutral'} href="/tasks?filter=approval" />
		<Kpi icon="pause" label="Paused on quota" value={daemon.paused.length} tone="accent" href="/brain" />
		<Kpi icon="check" label="Completed" value={done} tone="success" hint={problems ? `${problems} failed / interrupted` : undefined} href="/tasks" />
	</div>

	<div class="grid-main">
		<div class="stack">
			<Card title="Approval inbox" subtitle="Root changes paused by policy “{policy}”">
				{#snippet actions()}<Button variant="ghost" size="sm" href="/policy">Policy</Button>{/snippet}
				{#if daemon.pendingApprovals.length}
					<div class="stack">
						{#each daemon.pendingApprovals as t (t.id)}
							<ApprovalCard task={t} />
						{/each}
					</div>
				{:else}
					<EmptyState icon="shield" title="Nothing waiting on you">Root-level changes will appear here before they run.</EmptyState>
				{/if}
			</Card>

			<Card title="Recent tasks" padded={false}>
				{#snippet actions()}<Button variant="ghost" size="sm" href="/tasks">All tasks</Button>{/snippet}
				<div class="rows">
					{#each daemon.tasks.slice(0, 6) as t (t.id)}
						<TaskRow task={t} />
					{:else}
						<EmptyState icon="tasks" title="No tasks yet">Describe a goal above to start.</EmptyState>
					{/each}
				</div>
			</Card>
		</div>

		<div class="stack">
			<Card title="Live desktop" subtitle=":99 · isolated from your session">
				{#snippet actions()}<Button variant="ghost" size="sm" href="/display">Open</Button>{/snippet}
				<DisplayViewport />
			</Card>

			<Card title="Security posture">
				<dl class="posture">
					<dt>Brain</dt>
					<dd class="mono">{s?.brain.backend ?? '—'}{s?.brain.provider ? ` · ${s.brain.provider}` : ''}{#if s?.brain.strict_local_llm} <Badge tone="success">strict-local</Badge>{/if}</dd>
					<dt>Approval gate</dt>
					<dd class="mono">{policy}</dd>
					<dt>Vault handles</dt>
					<dd>{s?.secret_names?.length ?? 0} secrets · values never reach the AI</dd>
					<dt>Toolbelt</dt>
					<dd class="tiers">
						{#each tiers as t (t.tier)}
							<Badge tone={`tier-${t.tier.toLowerCase()}` as 'tier-a'} mono><span class="visually-hidden">Tier{' '}</span>{t.tier} {t.built}/{t.total}<span class="visually-hidden">{' '}built</span></Badge>
						{:else}
							<span class="muted">not reported by ulad</span>
						{/each}
					</dd>
				</dl>
			</Card>
		</div>
	</div>
</div>

<style>
	.grid-main {
		display: grid;
		grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
		gap: var(--space-4);
		align-items: start;
	}
	.rows {
		display: grid;
		padding: var(--space-2);
	}
	.posture {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: var(--space-3) var(--space-4);
		margin: 0;
	}
	dt {
		font: var(--text-label);
		font-size: 11.5px;
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
		color: var(--fg-muted);
		padding-top: 2px;
	}
	dd {
		margin: 0;
		font: var(--text-body);
	}
	.tiers {
		display: flex;
		gap: var(--space-1);
		flex-wrap: wrap;
	}
	@media (max-width: 1100px) {
		.grid-main {
			grid-template-columns: 1fr;
		}
	}
</style>
