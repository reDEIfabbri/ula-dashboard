<script lang="ts">
	import { toasts } from '../stores/toasts.svelte.ts';
	import Icon from './Icon.svelte';
	import type { IconName } from './icons.ts';

	const ICON: Record<string, IconName> = { success: 'check', danger: 'alert', warning: 'alert', info: 'info', neutral: 'info', accent: 'info' };
	const PREFIX: Record<string, string> = { success: 'Success', danger: 'Error', warning: 'Warning' };

	const polite = $derived(toasts.items.filter((t) => t.tone !== 'danger'));
	const urgent = $derived(toasts.items.filter((t) => t.tone === 'danger'));
</script>

{#snippet toast(t: (typeof toasts.items)[number])}
	<div class="toast {t.tone}">
		<span class="ic" aria-hidden="true"><Icon name={ICON[t.tone] ?? 'info'} size={16} /></span>
		<div class="msg">
			<strong>{#if PREFIX[t.tone]}<span class="visually-hidden">{PREFIX[t.tone]}:{' '}</span>{/if}{t.title}</strong>
			{#if t.body}<p>{t.body}</p>{/if}
		</div>
		<button type="button" aria-label="Dismiss notification: {t.title}" onclick={() => toasts.dismiss(t.id)}>
			<Icon name="x" size={16} />
		</button>
	</div>
{/snippet}

<!--
	Both live regions are always in the DOM so screen readers register them before content arrives.
	Hover / focus inside the stack pauses auto-dismiss.
-->
<section
	class="toasts"
	aria-label="Notifications"
	onmouseenter={() => toasts.hold()}
	onmouseleave={() => toasts.release()}
	onfocusin={() => toasts.hold()}
	onfocusout={(e) => {
		if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) toasts.release();
	}}
>
	<div role="alert" class="region">
		{#each urgent as t (t.id)}{@render toast(t)}{/each}
	</div>
	<div role="status" class="region">
		{#each polite as t (t.id)}{@render toast(t)}{/each}
	</div>
</section>

<style>
	.toasts {
		position: fixed;
		right: var(--space-5);
		bottom: var(--space-5);
		z-index: 100;
		width: min(400px, calc(100vw - 40px));
		display: grid;
		gap: var(--space-2);
		pointer-events: none;
	}
	.region {
		display: grid;
		gap: var(--space-2);
	}
	.toast {
		--c: var(--fg-muted);
		pointer-events: auto;
		position: relative;
		display: flex;
		gap: var(--space-3);
		align-items: flex-start;
		padding: var(--space-3) var(--space-3) var(--space-3) var(--space-4);
		background: var(--bg-raised);
		border: 1px solid color-mix(in srgb, var(--c) 45%, var(--border));
		border-left: 4px solid var(--c);
		box-shadow: var(--shadow-md);
		clip-path: polygon(0 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%);
		animation: in var(--duration-base) var(--ease-out);
	}
	.success { --c: var(--success); }
	.danger { --c: var(--danger); }
	.warning { --c: var(--warning); }
	.info { --c: var(--info); }
	.accent { --c: var(--accent-2); }
	.ic {
		color: var(--c);
		margin-top: 1px;
	}
	.msg {
		flex: 1;
		min-width: 0;
	}
	strong {
		font: var(--text-label);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	p {
		font: var(--text-caption);
		color: var(--fg-muted);
		margin-top: 2px;
		word-break: break-word;
	}
	button {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		flex-shrink: 0;
		background: none;
		border: 1px solid transparent;
		color: var(--fg-muted);
		cursor: pointer;
	}
	button:hover {
		color: var(--fg);
		border-color: var(--border);
		background: var(--bg-hover);
	}
	button:focus-visible {
		outline-offset: -2px;
	}
	@keyframes in {
		from {
			transform: translateX(12px);
			opacity: 0;
		}
	}
	@media (forced-colors: active) {
		.toast {
			border: 1px solid CanvasText;
		}
	}
</style>
