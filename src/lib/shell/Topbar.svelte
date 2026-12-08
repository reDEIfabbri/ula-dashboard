<script lang="ts">
	import { api } from '../api/index.ts';
	import { daemon } from '../stores/daemon.svelte.ts';
	import { theme } from '../stores/theme.svelte.ts';
	import Icon from '../ui/Icon.svelte';
	import { relativeTime } from '../util/format.ts';

	let { onmenu, navOpen = false }: { onmenu: () => void; navOpen?: boolean } = $props();

	const STATUS = {
		connecting: { label: 'Connecting…', tone: 'neutral' },
		online: { label: 'ulad online', tone: 'success' },
		offline: { label: 'ulad unreachable', tone: 'danger' },
		unauthorized: { label: 'Locked', tone: 'warning' }
	} as const;

	const s = $derived(STATUS[daemon.connection]);
	const brain = $derived(daemon.snapshot?.brain);
	const viewers = $derived(daemon.snapshot?.active_viewers ?? 0);

	let tick = $state(Date.now());
	$effect(() => {
		const t = setInterval(() => (tick = Date.now()), 5000);
		return () => clearInterval(t);
	});
</script>

<header class="topbar">
	<button
		id="nav-toggle"
		class="icon-btn menu"
		type="button"
		aria-label="Open navigation"
		aria-controls="primary-nav"
		aria-expanded={navOpen}
		onclick={onmenu}
	>
		<Icon name="menu" />
	</button>

	<div class="status {s.tone}">
		<span class="dot" aria-hidden="true"></span>
		<!-- Only the connection state is live; the ticking sync time would be noise. -->
		<span role="status" class="label">{s.label}</span>
		{#if daemon.lastUpdated && daemon.connection === 'online'}
			<span class="sub">· synced {relativeTime(daemon.lastUpdated, tick)}</span>
		{/if}
		{#if daemon.error && daemon.connection !== 'online'}
			<span class="visually-hidden">: {daemon.error}</span>
		{/if}
	</div>

	{#if api.kind === 'mock'}
		<span class="mock">Mock daemon<span class="visually-hidden">{' '}(VITE_ULA_MOCK=1, no real ulad)</span></span>
	{/if}

	<div class="spacer"></div>

	{#if brain}
		<a class="chip" href="/brain">
			<Icon name="cpu" size={15} />
			<span class="visually-hidden">Active LLM backend:</span>
			<span class="mono brain">{brain.backend}{brain.provider ? ` · ${brain.provider}` : ''}</span>
			{#if brain.strict_local_llm}<span class="local">strict-local</span>{/if}
		</a>
	{/if}

	{#if viewers > 0}
		<a class="chip" href="/display">
			<Icon name="eye" size={15} />
			<span aria-hidden="true">{viewers}</span>
			<span class="visually-hidden">{viewers} active stream viewer{viewers === 1 ? '' : 's'}</span>
		</a>
	{/if}

	<button
		class="icon-btn"
		type="button"
		aria-label="Light theme"
		aria-pressed={theme.current === 'light'}
		onclick={() => theme.toggle()}
	>
		<Icon name={theme.current === 'dark' ? 'sun' : 'moon'} />
	</button>
	{#if daemon.authRequired && daemon.connection !== 'unauthorized'}
		<button class="icon-btn" type="button" aria-label="Lock console (log out)" onclick={() => daemon.logout()}>
			<Icon name="logout" />
		</button>
	{/if}
</header>

<style>
	.topbar {
		position: sticky;
		top: 0;
		z-index: 20;
		display: flex;
		align-items: center;
		gap: var(--space-3);
		height: var(--topbar-height);
		padding: 0 var(--space-6);
		border-bottom: 1px solid var(--border);
		background: color-mix(in srgb, var(--bg-canvas) 88%, transparent);
		backdrop-filter: blur(10px);
	}
	/* hazard tick along the bottom-left edge (decorative) */
	.topbar::after {
		content: '';
		position: absolute;
		left: 0;
		bottom: -1px;
		width: 120px;
		height: 3px;
		background: var(--hazard);
	}
	.spacer {
		flex: 1;
	}
	.status {
		--c: var(--fg-subtle);
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: 4px 10px 4px 8px;
		border: 1px solid color-mix(in srgb, var(--c) 45%, var(--border));
		background: color-mix(in srgb, var(--c) 8%, transparent);
	}
	.label {
		font: var(--text-label);
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
		color: var(--fg);
	}
	.status .sub {
		font: var(--text-caption);
		color: var(--fg-subtle);
	}
	.dot {
		width: 8px;
		height: 8px;
		background: var(--c);
		transform: rotate(45deg);
		box-shadow: 0 0 8px var(--c);
	}
	.success { --c: var(--success); }
	.danger { --c: var(--danger); }
	.warning { --c: var(--warning); }
	.mock {
		font: var(--text-badge);
		padding: 2px 8px;
		border: 1px dashed color-mix(in srgb, var(--accent-2) 60%, transparent);
		background: var(--accent-2-soft);
		color: var(--accent-2);
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 32px;
		padding: 0 var(--space-3);
		border: 1px solid var(--border);
		background: var(--bg-surface);
		color: var(--fg-muted);
		font: var(--text-caption);
		text-decoration: none;
	}
	.chip:hover {
		color: var(--fg);
		border-color: var(--border-strong);
	}
	.local {
		color: var(--success);
		font-family: var(--font-mono);
	}
	.icon-btn {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border: 1px solid transparent;
		background: transparent;
		color: var(--fg-muted);
		cursor: pointer;
	}
	.icon-btn:hover {
		background: var(--bg-hover);
		border-color: var(--border);
		color: var(--fg);
	}
	.menu {
		display: none;
	}
	@media (max-width: 960px) {
		.menu {
			display: grid;
		}
		.topbar {
			padding: 0 var(--space-4);
		}
		.status .sub {
			display: none;
		}
		/* visually hidden, still part of the link's accessible name */
		.chip .brain {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}
	/* tiny screens (WCAG 1.4.10 reflow at 320px): let the bar wrap instead of overflowing */
	@media (max-width: 480px) {
		.topbar {
			flex-wrap: wrap;
			height: auto;
			min-height: var(--topbar-height);
			padding-block: var(--space-2);
			row-gap: var(--space-2);
			gap: var(--space-2);
		}
		.status {
			min-width: 0;
		}
	}
	@media (forced-colors: active) {
		.dot {
			forced-color-adjust: none;
			background: CanvasText;
		}
	}
</style>
