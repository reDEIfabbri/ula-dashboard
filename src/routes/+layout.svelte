<script lang="ts">
	import '@fontsource-variable/inter/wght.css';
	import '@fontsource/chakra-petch/500.css';
	import '@fontsource/chakra-petch/600.css';
	import '@fontsource/chakra-petch/700.css';
	import '@fontsource/jetbrains-mono/400.css';
	import '@fontsource/jetbrains-mono/500.css';
	import '#lib/design/base.css';
	import { afterNavigate } from '$app/navigation';
	import { onMount, tick, type Snippet } from 'svelte';
	import { daemon } from '#lib/stores/daemon.svelte.ts';
	import { theme } from '#lib/stores/theme.svelte.ts';
	import LoginGate from '#lib/shell/LoginGate.svelte';
	import Sidebar from '#lib/shell/Sidebar.svelte';
	import Topbar from '#lib/shell/Topbar.svelte';
	import Toasts from '#lib/ui/Toasts.svelte';

	let { children }: { children: Snippet } = $props();
	let navOpen = $state(false);
	/** Below 960px the nav is an off-canvas modal; above it, a static landmark. */
	let compact = $state(false);
	const modalNav = $derived(compact && navOpen);

	onMount(() => {
		theme.init();
		void daemon.start();
		const mq = matchMedia('(max-width: 960px)');
		const sync = () => {
			compact = mq.matches;
			if (!compact) navOpen = false;
		};
		sync();
		mq.addEventListener('change', sync);
		return () => {
			mq.removeEventListener('change', sync);
			daemon.stop();
		};
	});

	afterNavigate(() => {
		navOpen = false;
	});

	async function closeNav() {
		if (!navOpen) return;
		navOpen = false;
		await tick();
		document.getElementById('nav-toggle')?.focus();
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && modalNav) {
			e.preventDefault();
			void closeNav();
		}
	}
</script>

<svelte:window {onkeydown} />

{#if daemon.connection === 'unauthorized'}
	<LoginGate />
{:else}
	<a class="skip-link" href="#main">Skip to content</a>
	<div class="app">
		<Sidebar bind:open={navOpen} {compact} onclose={closeNav} />
		{#if modalNav}
			<!-- Pointer convenience only: keyboard users close with Escape or the nav's close button. -->
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<div class="scrim" aria-hidden="true" onclick={closeNav}></div>
		{/if}
		<div class="main" inert={modalNav}>
			<Topbar navOpen={navOpen} onmenu={() => (navOpen = true)} />
			<main id="main" class="content" tabindex="-1">
				{@render children()}
			</main>
		</div>
	</div>
{/if}
<Toasts />

<style>
	.app {
		display: flex;
		min-height: 100vh;
	}
	.main {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	.content {
		width: 100%;
		max-width: var(--content-max);
		margin: 0 auto;
		padding: var(--space-8) var(--space-6) var(--space-12);
	}
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 40;
		background: var(--scrim);
	}
	@media (max-width: 640px) {
		.content {
			padding: var(--space-5) var(--space-4) var(--space-10);
		}
	}
</style>
