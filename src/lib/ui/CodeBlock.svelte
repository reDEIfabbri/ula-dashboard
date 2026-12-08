<script lang="ts">
	import Icon from './Icon.svelte';

	let { code, label, maxHeight = '420px', wrap = false }: { code: string; label?: string; maxHeight?: string; wrap?: boolean } = $props();
	let status = $state<'idle' | 'copied' | 'failed'>('idle');
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		try {
			await navigator.clipboard.writeText(code);
			status = 'copied';
		} catch {
			status = 'failed';
		}
		clearTimeout(timer);
		timer = setTimeout(() => (status = 'idle'), 2000);
	}
</script>

<div class="code">
	<div class="bar">
		<span class="label">{label ?? ''}</span>
		<button type="button" onclick={copy}>
			<Icon name={status === 'copied' ? 'check' : 'copy'} size={14} />
			Copy{#if label}<span class="visually-hidden">{' '}{label}</span>{/if}
		</button>
		<span class="visually-hidden" role="status">
			{status === 'copied' ? 'Copied to clipboard' : status === 'failed' ? 'Copy failed: clipboard not available' : ''}
		</span>
	</div>
	<!-- Scrollable box must be keyboard-reachable (WCAG 2.1.1); a group, not a landmark, to avoid landmark clutter. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<pre
		style:max-height={maxHeight}
		class:wrap
		tabindex="0"
		role="group"
		aria-label={label ?? 'Code'}>{code || '—'}</pre>
</div>

<style>
	.code {
		border: 1px solid var(--border);
		border-left: 3px solid color-mix(in srgb, var(--accent) 60%, var(--border));
		background: var(--bg-sunken);
		min-width: 0;
	}
	.bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--space-2);
		padding: 4px 6px 4px 10px;
		border-bottom: 1px solid var(--border);
		font: var(--text-caption);
		color: var(--fg-subtle);
	}
	.label {
		font-family: var(--font-mono);
		font-size: 11.5px;
	}
	button {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		min-height: 26px;
		padding: 0 8px;
		background: none;
		border: 1px solid transparent;
		color: var(--fg-muted);
		font: var(--text-label);
		font-size: 11px;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		cursor: pointer;
	}
	button:hover {
		color: var(--fg);
		border-color: var(--border);
		background: var(--bg-hover);
	}
	pre {
		margin: 0;
		padding: var(--space-3);
		overflow: auto;
		color: var(--fg);
	}
	pre:focus-visible {
		outline-offset: -2px;
	}
	.wrap {
		white-space: pre-wrap;
		word-break: break-word;
	}
</style>
