<script lang="ts">
	import { page } from '$app/state';
	import type { Snippet } from 'svelte';

	let { title, description, actions, meta }: {
		title: string;
		description?: string;
		actions?: Snippet;
		meta?: Snippet;
	} = $props();
</script>

<!-- Unique document title per page (WCAG 2.4.2); SvelteKit's route announcer reads it on navigation. -->
<svelte:head><title>{title} · ULA Operator</title></svelte:head>

<header class="page-header">
	<div class="text">
		<p class="eyebrow" aria-hidden="true">
			<span class="sig">ULA</span> // sector {page.url.pathname === '/' ? '/ops' : page.url.pathname}
		</p>
		<div class="row">
			<h1>{title}</h1>
			{#if meta}{@render meta()}{/if}
		</div>
		{#if description}<p class="desc">{description}</p>{/if}
	</div>
	{#if actions}<div class="row">{@render actions()}</div>{/if}
	<div class="rule" aria-hidden="true"></div>
</header>

<style>
	.page-header {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--space-4);
		flex-wrap: wrap;
		margin-bottom: var(--space-6);
		padding-bottom: var(--space-4);
	}
	.text {
		display: grid;
		gap: var(--space-1);
	}
	.sig {
		color: var(--accent-text);
	}
	h1 {
		font: var(--text-display);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.desc {
		max-width: 75ch;
		color: var(--fg-muted);
	}
	/* bottom rule: Argent segment + hairline */
	.rule {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--border);
	}
	.rule::before {
		content: '';
		position: absolute;
		left: 0;
		bottom: 0;
		width: 96px;
		height: 3px;
		background: var(--accent);
		clip-path: polygon(0 0, calc(100% - 3px) 0, 100% 100%, 0 100%);
	}
</style>
