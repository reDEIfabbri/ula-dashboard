<script lang="ts">
	import type { Snippet } from 'svelte';
	import { rovingKeydown } from './a11y.ts';

	/**
	 * WAI-ARIA tabs: one tab stop, ←/→/Home/End move + activate, each tab controls the panel.
	 * Pass the content as the `panel` snippet so it is wrapped in a labelled role="tabpanel".
	 */
	let { tabs, active = $bindable(), label, panel }: {
		tabs: { id: string; label: string; count?: number }[];
		active: string;
		/** accessible name of the tablist, e.g. "Task filters" */
		label: string;
		panel?: Snippet;
	} = $props();

	const uid = $props.id();
	const tabId = (id: string) => `${uid}-tab-${id}`;
	const panelId = `${uid}-panel`;
	// If `active` isn't one of the tabs, keep the first one reachable by Tab.
	const current = $derived(tabs.some((t) => t.id === active) ? active : tabs[0]?.id);
</script>

<!-- svelte-ignore a11y_interactive_supports_focus -->
<div class="tabs" role="tablist" aria-label={label} onkeydown={(e) => rovingKeydown(e, '[role="tab"]')}>
	{#each tabs as t (t.id)}
		{@const selected = current === t.id}
		<button
			type="button"
			role="tab"
			id={tabId(t.id)}
			aria-selected={selected}
			aria-controls={panel ? panelId : undefined}
			tabindex={selected ? 0 : -1}
			class:active={selected}
			onclick={() => (active = t.id)}
		>
			{t.label}
			{#if t.count !== undefined}<span class="count" aria-hidden="true">{t.count}</span><span class="visually-hidden">{` (${t.count})`}</span>{/if}
		</button>
	{/each}
</div>

{#if panel}
	<div class="panel" role="tabpanel" id={panelId} aria-labelledby={current ? tabId(current) : undefined}>
		{@render panel()}
	</div>
{/if}

<style>
	.tabs {
		/* containing block for visually-hidden spans, so they stay inside the scroll clip */
		position: relative;
		display: flex;
		gap: 2px;
		border-bottom: 1px solid var(--border);
		overflow-x: auto;
	}
	button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 36px;
		padding: var(--space-2) var(--space-3);
		background: none;
		border: 0;
		border-bottom: 3px solid transparent;
		margin-bottom: -1px;
		color: var(--fg-muted);
		font: var(--text-label);
		font-size: 12px;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		cursor: pointer;
		white-space: nowrap;
	}
	button:hover {
		color: var(--fg);
		background: var(--bg-hover);
	}
	button:focus-visible {
		outline-offset: -2px;
	}
	.active {
		color: var(--fg);
		border-bottom-color: var(--accent);
		background: linear-gradient(0deg, var(--accent-soft), transparent);
	}
	.count {
		font: var(--text-badge);
		font-size: 10.5px;
		padding: 0 5px;
		background: var(--bg-active);
		color: var(--fg-muted);
	}
	.active .count {
		background: var(--accent);
		color: var(--fg-on-accent);
	}
	.panel {
		min-width: 0;
	}
	@media (forced-colors: active) {
		.active {
			border-bottom-color: Highlight;
		}
	}
</style>
