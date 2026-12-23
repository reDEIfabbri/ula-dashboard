<script lang="ts">
	import { page } from '$app/state';
	import { tick } from 'svelte';
	import { MILESTONES } from '../domain/roadmap.ts';
	import { MODULES, NAV_GROUPS, type ModuleDefinition, type NavGroup } from '../modules/registry.ts';
	import { daemon } from '../stores/daemon.svelte.ts';
	import BrandMark from '../ui/BrandMark.svelte';
	import Icon from '../ui/Icon.svelte';

	let { open = $bindable(false), compact = false, onclose }: {
		open?: boolean;
		/** off-canvas (modal) mode below 960px */
		compact?: boolean;
		onclose: () => void;
	} = $props();

	let closeBtn: HTMLButtonElement | undefined = $state();

	const groups = Object.keys(NAV_GROUPS) as NavGroup[];

	const isActive = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);

	const isLive = (m: ModuleDefinition) => !daemon.capabilities || m.requires.every((f) => daemon.has(f));

	function badge(m: ModuleDefinition): number {
		if (m.badge === 'approvals') return daemon.pendingApprovals.length;
		if (m.badge === 'paused') return daemon.paused.length;
		return 0;
	}
	const badgeLabel = (m: ModuleDefinition, n: number) =>
		m.badge === 'approvals' ? `${n} awaiting approval` : `${n} paused on quota`;

	// Move focus into the drawer when it opens as a modal.
	$effect(() => {
		if (compact && open) void tick().then(() => closeBtn?.focus());
	});
</script>

<nav
	id="primary-nav"
	class="sidebar"
	class:open
	aria-label="Primary"
	inert={compact && !open}
>
	<div class="brand-row">
		<a class="brand" href="/">
			<BrandMark size={34} />
			<span class="brand-text">
				<strong>ULA</strong>
				<span>Operator terminal</span>
			</span>
		</a>
		{#if compact}
			<button bind:this={closeBtn} class="close" type="button" aria-label="Close navigation" onclick={onclose}>
				<Icon name="x" />
			</button>
		{/if}
	</div>
	<div class="hazard" aria-hidden="true"></div>

	{#each groups as g, gi (g)}
		<div class="group">
			<div class="group-label" id="nav-{g}">
				<span class="idx" aria-hidden="true">{String(gi + 1).padStart(2, '0')} //</span>
				{NAV_GROUPS[g]}
			</div>
			<ul aria-labelledby="nav-{g}">
				{#each MODULES.filter((m) => m.group === g) as m (m.id)}
					{@const n = badge(m)}
					{@const active = isActive(m.href)}
					<li>
						<a href={m.href} class:active aria-current={active ? 'page' : undefined}>
							<Icon name={m.icon} size={17} />
							<span class="title">{m.title}</span>
							{#if n > 0}
								<span class="count" class:warn={m.badge === 'approvals'}>
									<span aria-hidden="true">{n}</span>
									<span class="visually-hidden">{' '}({badgeLabel(m, n)})</span>
								</span>
							{:else if !isLive(m)}
								<span class="planned">
									<span class="visually-hidden">{' '}(preview, planned for{' '}</span>{MILESTONES[m.milestone].label}<span class="visually-hidden">)</span>
								</span>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		</div>
	{/each}

	<div class="foot">
		<span class="eyebrow">ulad</span>
		<span class="mono">{daemon.capabilities?.version ?? '…'}</span>
		<span class="facility">Facility 127.0.0.1 · Clearance: operator</span>
	</div>
</nav>

<style>
	.sidebar {
		position: sticky;
		top: 0;
		height: 100vh;
		width: var(--sidebar-width);
		flex-shrink: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		padding: var(--space-4) var(--space-3);
		border-right: 1px solid var(--border);
		background:
			linear-gradient(180deg, color-mix(in srgb, var(--ula-primary) 6%, transparent), transparent 220px),
			var(--bg-surface);
		overflow-y: auto;
	}
	.brand-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-1) var(--space-2);
		color: var(--fg);
		text-decoration: none;
	}
	.brand-text {
		display: grid;
		line-height: 1;
	}
	.brand strong {
		font: 700 24px/1 var(--font-display);
		letter-spacing: 0.14em;
	}
	.brand-text span {
		margin-top: 4px;
		font: var(--text-label);
		font-size: 10.5px;
		text-transform: uppercase;
		letter-spacing: 0.16em;
		color: var(--accent-text);
	}
	.close {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border: 1px solid var(--border);
		background: var(--bg-raised);
		color: var(--fg);
		cursor: pointer;
	}
	.hazard {
		height: 6px;
		margin: 0 var(--space-2);
		background: var(--hazard);
		opacity: 0.85;
		clip-path: polygon(4px 0, 100% 0, calc(100% - 4px) 100%, 0 100%);
	}
	.group-label {
		padding: 0 var(--space-3);
		margin-bottom: var(--space-1);
		font: var(--text-label);
		font-size: 11px;
		letter-spacing: var(--tracking-caps);
		text-transform: uppercase;
		color: var(--fg-subtle);
	}
	.idx {
		color: var(--accent-text);
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
	}
	li a {
		position: relative;
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: 38px;
		padding: 0 var(--space-3);
		color: var(--fg-muted);
		font: var(--text-label);
		font-size: 13.5px;
		letter-spacing: 0.03em;
		text-transform: uppercase;
		text-decoration: none;
		border-left: 3px solid transparent;
		transition: background var(--duration-fast), color var(--duration-fast);
	}
	li a:hover {
		background: var(--bg-hover);
		color: var(--fg);
	}
	li a.active {
		border-left-color: var(--accent);
		background: linear-gradient(90deg, var(--accent-soft), transparent);
		color: var(--fg);
	}
	li a.active::after {
		content: '';
		position: absolute;
		right: var(--space-2);
		width: 6px;
		height: 6px;
		background: var(--accent);
		transform: rotate(45deg);
	}
	li a.active :global(svg) {
		color: var(--accent-text);
	}
	.title {
		flex: 1;
	}
	.count {
		min-width: 22px;
		height: 20px;
		padding: 0 6px;
		display: grid;
		place-items: center;
		font: var(--text-badge);
		font-weight: 600;
		border: 1px solid color-mix(in srgb, var(--accent-2) 50%, transparent);
		background: var(--accent-2-soft);
		color: var(--accent-2);
		margin-right: var(--space-3);
	}
	.count.warn {
		border-color: transparent;
		background: var(--ula-warning);
		color: var(--fg-on-warning);
	}
	.planned {
		font: var(--text-badge);
		font-size: 10.5px;
		padding: 1px 6px;
		border: 1px dashed var(--border-strong);
		color: var(--fg-subtle);
		text-transform: none;
	}
	li a.active .planned,
	li a.active .count {
		margin-right: var(--space-4);
	}
	.foot {
		margin-top: auto;
		display: grid;
		gap: 2px;
		padding: var(--space-3);
		border-top: 1px solid var(--border);
		font: var(--text-caption);
		color: var(--fg-subtle);
	}
	.foot .mono {
		color: var(--fg-muted);
	}
	.facility {
		font-size: 11px;
	}
	@media (max-width: 960px) {
		.sidebar {
			position: fixed;
			inset: 0 auto 0 0;
			z-index: 50;
			transform: translateX(-100%);
			visibility: hidden;
			transition: transform var(--duration-base) var(--ease-out), visibility 0s linear var(--duration-base);
			box-shadow: var(--shadow-md);
		}
		.sidebar.open {
			transform: none;
			visibility: visible;
			transition: transform var(--duration-base) var(--ease-out);
		}
	}
	@media (forced-colors: active) {
		li a {
			border-left-color: Canvas;
		}
		li a.active {
			border-left-color: Highlight;
			forced-color-adjust: none;
			background: Highlight;
			color: HighlightText;
		}
		li a.active :global(svg) {
			color: HighlightText;
		}
	}
</style>
