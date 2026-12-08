<script lang="ts">
	import { splitSecretHandles } from '../../util/format.ts';
	import Icon from '../../ui/Icon.svelte';

	let { text }: { text: string } = $props();
	const parts = $derived(splitSecretHandles(text));
</script>

{#each parts as p, i (i)}{#if p.secret}<span class="handle" title="Vault handle — the value never reaches the LLM, logs or this UI"><Icon name="lock" size={12} /><span class="visually-hidden">vault handle{' '}</span>{p.text}</span>{:else}{p.text}{/if}{/each}

<style>
	.handle {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 0 6px;
		border: 1px solid color-mix(in srgb, var(--accent-2) 45%, transparent);
		background: var(--accent-2-soft);
		color: var(--accent-2);
		font-family: var(--font-mono);
		font-size: 0.92em;
		white-space: nowrap;
		vertical-align: baseline;
	}
</style>
