<script lang="ts">
	import type { HelperCatalog, HelperTier, UlaApi } from '../../api/index.ts';
	import { alwaysAsks, CORE, plannedHelpers } from '../../domain/helpers.ts';
	import { MILESTONES } from '../../domain/roadmap.ts';
	import Badge from '../../ui/Badge.svelte';
	import EmptyState from '../../ui/EmptyState.svelte';
	import Icon from '../../ui/Icon.svelte';
	import Tabs from '../../ui/Tabs.svelte';
	import TierBadge from '../../ui/TierBadge.svelte';

	let { source }: { source: UlaApi } = $props();

	interface Row {
		name: string;
		tier: HelperTier;
		section: string;
		title: string;
		privilege: string;
		always?: string;
		replay?: boolean;
		installed?: boolean;
		/** Milestone label; undefined for what is built. */
		planned?: { label: string; title: string };
	}

	let tier = $state<string>('all');
	let status = $state<'all' | 'built' | 'planned'>('all');
	let q = $state('');
	let catalog = $state<HelperCatalog | null>(null);
	let error = $state('');

	$effect(() => {
		let current = true;
		source.helpers.catalog().then(
			(c) => {
				if (!current) return;
				catalog = c;
				error = '';
			},
			(err) => {
				if (current) error = err instanceof Error ? err.message : String(err);
			}
		);
		return () => (current = false);
	});

	const rows = $derived.by((): Row[] => {
		if (!catalog) return [];
		const c = catalog;
		return [
			...CORE.map((b): Row => ({ ...b, tier: 'core', section: 'Core binaries' })),
			...c.helpers.map((h): Row => ({ ...h, section: h.area, always: alwaysAsks(c, h.name) })),
			...plannedHelpers(c).map((p): Row => ({ name: p.name, tier: p.tier, title: p.title, section: 'Planned', privilege: 'not built yet', planned: MILESTONES[p.milestone] }))
		];
	});
	/** ulad runs ula-fetch itself, so it is listed with the core. */
	const inTier = (r: Row, t: string) => t === 'all' || r.tier === t || (t === 'core' && r.tier === 'ulad');
	const list = $derived(
		rows.filter(
			(r) =>
				inTier(r, tier) &&
				(status === 'all' || (status === 'planned') === (r.planned !== undefined)) &&
				(!q || `${r.name} ${r.title} ${r.privilege}`.toLowerCase().includes(q.toLowerCase()))
		)
	);
	const sections = $derived([...new Set(list.map((r) => r.section))]);
	const count = (t: string) => rows.filter((r) => inTier(r, t)).length;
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
			<option value="built">Built</option>
			<option value="planned">Planned</option>
		</select>
		<div class="search">
			<Icon name="search" size={15} />
			<input type="search" placeholder="Search helpers" bind:value={q} aria-label="Search helpers" />
		</div>
	</div>
</div>

<p class="visually-hidden" role="status">{list.length} helper{list.length === 1 ? '' : 's'} shown</p>

{#if error}
	<EmptyState icon="alert" title="Couldn't load the helpers">{error}</EmptyState>
{/if}

{#each sections as section (section)}
	<section class="domain">
		<h2>{section}</h2>
		<div class="table" role="table" aria-label={section}>
			<div class="tr th" role="row">
				<span role="columnheader">Helper</span>
				<span role="columnheader">Purpose</span>
				<span role="columnheader">Privilege</span>
				<span role="columnheader">Flags</span>
				<span role="columnheader">Status</span>
			</div>
			{#each list.filter((r) => r.section === section) as r (r.name)}
				<div class="tr" role="row" class:planned={r.planned}>
					<div class="name" role="cell">
						<code>{r.name}</code>
						<TierBadge tier={r.tier} />
					</div>
					<div class="title" role="cell">{r.title}</div>
					<div class="priv mono" role="cell" title="Privilege grant">{r.privilege}</div>
					<div class="flags" role="cell">
						{#if r.always !== undefined}<Badge tone="warning" title="ulad pauses for you under every approval policy, including auto">always asks{r.always ? `: ${r.always}` : ''}</Badge>{/if}
						{#if r.replay}<Badge tone="accent" title="reproduce.sh repeats its changes">replay</Badge>{/if}
					</div>
					<div class="state" role="cell">
						{#if r.planned}
							<Badge title={r.planned.title}>planned · {r.planned.label}</Badge>
						{:else if r.installed === false}
							<Badge tone="danger" dot>not installed</Badge>
						{:else}
							<Badge tone="success" dot>{r.installed ? 'installed' : 'built'}</Badge>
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
