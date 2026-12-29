<script lang="ts">
	import type { HelperStatus, HelperTier, UlaApi } from '../../api/index.ts';
	import { DOMAIN_LABELS, HELPERS, type HelperDomain } from '../../domain/helpers.ts';
	import { MILESTONES } from '../../domain/roadmap.ts';
	import Badge from '../../ui/Badge.svelte';
	import Icon from '../../ui/Icon.svelte';
	import Tabs from '../../ui/Tabs.svelte';
	import TierBadge from '../../ui/TierBadge.svelte';
	import { relativeTime } from '../../util/format.ts';

	let { source }: { source: UlaApi } = $props();

	let tier = $state<string>('all');
	let status = $state<'all' | 'implemented' | 'planned'>('all');
	let q = $state('');
	let inventory = $state<Map<string, HelperStatus>>(new Map());

	$effect(() => {
		source.helpers.list().then((l) => (inventory = new Map(l.map((x) => [x.name, x]))), () => {});
	});

	const list = $derived(
		HELPERS.filter(
			(h) =>
				(tier === 'all' || h.tier === tier) &&
				(status === 'all' || h.status === status) &&
				(!q || `${h.name} ${h.title} ${h.privilege}`.toLowerCase().includes(q.toLowerCase()))
		)
	);
	const domains = $derived([...new Set(list.map((h) => h.domain))] as HelperDomain[]);
	const count = (t: HelperTier | 'all') => HELPERS.filter((h) => t === 'all' || h.tier === t).length;
</script>

<div class="toolbar">
	<Tabs
		bind:active={tier}
		label="Helper tier"
		tabs={[
			{ id: 'all', label: 'All', count: count('all') },
			{ id: 'core', label: 'Core', count: count('core') },
			{ id: 'A', label: 'Tier A', count: count('A') },
			{ id: 'B', label: 'Tier B', count: count('B') },
			{ id: 'C', label: 'Tier C', count: count('C') }
		]}
	/>
	<div class="row">
		<label class="visually-hidden" for="helper-status">Status filter</label>
		<select id="helper-status" bind:value={status}>
			<option value="all">All statuses</option>
			<option value="implemented">Implemented</option>
			<option value="planned">Planned</option>
		</select>
		<div class="search">
			<Icon name="search" size={15} />
			<input type="search" placeholder="Search helpers" bind:value={q} aria-label="Search helpers" />
		</div>
	</div>
</div>

<p class="visually-hidden" role="status">{list.length} helper{list.length === 1 ? '' : 's'} shown</p>

{#each domains as d (d)}
	<section class="domain">
		<h2>{DOMAIN_LABELS[d]}</h2>
		<div class="table" role="table" aria-label={DOMAIN_LABELS[d]}>
			<div class="tr th" role="row">
				<span role="columnheader">Helper</span>
				<span role="columnheader">Purpose</span>
				<span role="columnheader">Privilege</span>
				<span role="columnheader">Flags</span>
				<span role="columnheader">Status</span>
			</div>
			{#each list.filter((h) => h.domain === d) as h (h.name)}
				{@const inv = inventory.get(h.name)}
				<div class="tr" role="row" class:planned={h.status === 'planned'}>
					<div class="name" role="cell">
						<code>{h.name}</code>
						<TierBadge tier={h.tier} />
					</div>
					<div class="title" role="cell">{h.title}</div>
					<div class="priv mono" role="cell" title="Privilege grant">{h.privilege}</div>
					<div class="flags" role="cell">
						{#if h.alwaysApprove}<Badge tone="warning" title="ulad pauses for you under every approval policy, including auto">always asks{h.alwaysFor ? `: ${h.alwaysFor}` : ''}</Badge>{/if}
						{#if h.mutating}<Badge tone="accent" title="Emits idempotent commands into reproduce.sh">replay</Badge>{/if}
						{#if inv?.landlock}<Badge tone="success" title="Landlock LSM confinement">landlock</Badge>{/if}
						{#if inv?.seccomp}<Badge tone="success" title="seccomp-bpf filter">seccomp</Badge>{/if}
					</div>
					<div class="state" role="cell">
						{#if h.status === 'implemented'}
							{#if inv && !inv.installed}
								<Badge tone="danger" dot>not installed</Badge>
							{:else}
								<Badge tone="success" dot>built</Badge>
							{/if}
							{#if inv?.last_invoked}<span class="muted small">{inv.invocations_24h ?? 0}× · {relativeTime(inv.last_invoked)}</span>{/if}
						{:else}
							<Badge title={MILESTONES[h.milestone].title}>planned · {MILESTONES[h.milestone].label}</Badge>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	</section>
{/each}

<style>
	.toolbar {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: var(--space-4);
		flex-wrap: wrap;
		margin-bottom: var(--space-5);
	}
	select,
	.search {
		height: 36px;
		border: 1px solid var(--border-strong);
		background: var(--bg-sunken);
		color: var(--fg);
		font: var(--text-body);
		padding: 0 var(--space-3);
	}
	.search {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		color: var(--fg-subtle);
	}
	.search input {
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
	.domain {
		margin-bottom: var(--space-6);
	}
	h2 {
		font: var(--text-heading);
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
		margin-bottom: var(--space-2);
		color: var(--fg-muted);
	}
	h2::before {
		content: '// ';
		color: var(--accent-text);
	}
	.table {
		border: 1px solid var(--border);
		border-top: 2px solid var(--accent);
		background: var(--bg-surface);
	}
	.th {
		padding-top: var(--space-2);
		padding-bottom: var(--space-2);
		background: var(--bg-raised);
		font: var(--text-label);
		font-size: 11px;
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
		color: var(--fg-subtle);
	}
	.tr {
		display: grid;
		grid-template-columns: 250px minmax(0, 1.4fr) minmax(0, 1fr) 180px 170px;
		gap: var(--space-3);
		align-items: center;
		padding: var(--space-3) var(--space-4);
		border-bottom: 1px solid var(--border);
	}
	.tr:last-child {
		border-bottom: 0;
	}
	.tr.planned {
		background: repeating-linear-gradient(135deg, transparent 0 10px, color-mix(in srgb, var(--bg-raised) 60%, transparent) 10px 20px);
	}
	.tr.planned code {
		color: var(--fg-muted);
	}
	.name {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		justify-content: space-between;
	}
	.name code {
		font-weight: 600;
	}
	.title {
		font: var(--text-caption);
		color: var(--fg);
	}
	.priv {
		font-size: 11.5px;
		color: var(--fg-subtle);
	}
	.flags,
	.state {
		display: flex;
		gap: var(--space-1);
		flex-wrap: wrap;
		align-items: center;
	}
	.small {
		font: var(--text-caption);
		font-size: 11px;
	}
	@media (max-width: 1200px) {
		.tr {
			grid-template-columns: 1fr 1fr;
		}
		/* headers stay in the accessibility tree; the stacked layout labels itself */
		.th {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			padding: 0;
			border: 0;
		}
	}
</style>
