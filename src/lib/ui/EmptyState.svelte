<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import type { IconName } from './icons.ts';

	/** Not a heading: empty states sit at varying depths and must not break the heading outline. */
	let { icon = 'info', title, children }: { icon?: IconName; title: string; children?: Snippet } = $props();
</script>

<div class="empty">
	<div class="glyph" aria-hidden="true"><Icon name={icon} size={22} /></div>
	<p class="title">{title}</p>
	{#if children}<div class="muted">{@render children()}</div>{/if}
</div>

<style>
	.empty {
		display: grid;
		justify-items: center;
		text-align: center;
		gap: var(--space-2);
		padding: var(--space-10) var(--space-4);
	}
	.glyph {
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		background: var(--bg-raised);
		color: var(--fg-subtle);
		border: 1px dashed var(--border-strong);
		clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
	}
	.title {
		font: var(--text-heading);
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	.muted {
		max-width: 48ch;
		font: var(--text-caption);
	}
</style>
