<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	/**
	 * Label + control + hint/error. The hint (or error) is rendered with id `${id}-hint`;
	 * the control inside MUST reference it with `aria-describedby="{id}-hint"` (see `hintId`).
	 * When `error` is set it replaces the hint, gets an icon + "Error:" prefix (never colour only),
	 * and the control should carry `aria-invalid="true"`.
	 */
	let { label, hint, error, id, required = false, children }: {
		label: string;
		hint?: string;
		error?: string;
		id: string;
		required?: boolean;
		children: Snippet;
	} = $props();
</script>

<div class="field">
	<label for={id}>
		{label}
		{#if required}<span class="req" aria-hidden="true">*</span>{/if}
	</label>
	{@render children()}
	{#if error}
		<p class="hint error" id="{id}-hint">
			<Icon name="alert" size={14} />
			<span><span class="visually-hidden">Error:{' '}</span>{error}</span>
		</p>
	{:else if hint}
		<p class="hint" id="{id}-hint">{hint}</p>
	{/if}
</div>

<style>
	.field {
		display: grid;
		gap: 6px;
		min-width: 0;
	}
	label {
		font: var(--text-label);
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
		font-size: 11.5px;
		color: var(--fg-muted);
	}
	.req {
		color: var(--accent-text);
	}
	.hint {
		font: var(--text-caption);
		color: var(--fg-subtle);
	}
	.hint.error {
		display: flex;
		gap: 6px;
		align-items: flex-start;
		color: var(--danger);
	}
	.hint.error :global(svg) {
		margin-top: 2px;
	}
	.field :global(input:not([type='checkbox']):not([type='radio'])),
	.field :global(select),
	.field :global(textarea) {
		width: 100%;
		height: 38px;
		padding: 0 var(--space-3);
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-strong);
		border-bottom-width: 2px;
		background: var(--bg-sunken);
		color: var(--fg);
		font: var(--text-body);
	}
	.field :global(textarea) {
		height: auto;
		min-height: 88px;
		padding: var(--space-2) var(--space-3);
		resize: vertical;
	}
	.field :global(input:hover),
	.field :global(select:hover),
	.field :global(textarea:hover) {
		border-color: var(--fg-subtle);
	}
	.field :global(input:focus-visible),
	.field :global(select:focus-visible),
	.field :global(textarea:focus-visible) {
		border-color: var(--accent);
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}
	.field :global([aria-invalid='true']) {
		border-color: var(--ula-danger);
	}
	.field :global(::placeholder) {
		color: var(--fg-subtle);
		opacity: 1;
	}
</style>
