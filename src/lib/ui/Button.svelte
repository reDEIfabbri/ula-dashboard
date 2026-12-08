<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import Icon from './Icon.svelte';
	import type { IconName } from './icons.ts';

	type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
	interface Props extends HTMLButtonAttributes {
		variant?: Variant;
		size?: 'sm' | 'md';
		icon?: IconName;
		loading?: boolean;
		href?: string;
		/** Download links etc.: forwarded to the <a> when `href` is set. */
		download?: string | boolean;
		children?: Snippet;
	}

	let { variant = 'secondary', size = 'md', icon, loading = false, href, download, children, disabled, ...rest }: Props = $props();
</script>

{#if href}
	<a class="btn frame {variant} {size}" {href} {download} aria-label={rest['aria-label']} title={rest.title}>
		{#if icon}<Icon name={icon} size={size === 'sm' ? 15 : 17} />{/if}
		<span class="txt">{@render children?.()}</span>
	</a>
{:else}
	<!--
		`aria-disabled` instead of `disabled` while loading keeps focus on the button
		(a disabled button drops focus to <body>); clicks are swallowed below.
	-->
	<button
		class="btn frame {variant} {size}"
		disabled={disabled && !loading}
		aria-disabled={loading || undefined}
		aria-busy={loading || undefined}
		{...rest}
		onclick={(e) => {
			if (loading) {
				e.preventDefault();
				return;
			}
			rest.onclick?.(e);
		}}
	>
		{#if loading}
			<span class="spinner" aria-hidden="true"></span>
		{:else if icon}
			<Icon name={icon} size={size === 'sm' ? 15 : 17} />
		{/if}
		<span class="txt">{@render children?.()}</span>
	</button>
{/if}

<style>
	.btn {
		--cut: 7px;
		--frame-bg: var(--bg-raised);
		--frame-border: var(--border-strong);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		min-height: 38px;
		padding: 0 var(--space-4);
		color: var(--fg);
		font: var(--text-label);
		text-transform: uppercase;
		letter-spacing: 0.06em;
		cursor: pointer;
		white-space: nowrap;
		text-decoration: none;
		transition: color var(--duration-fast), filter var(--duration-fast);
	}
	.btn:hover {
		text-decoration: none;
	}
	.sm {
		--cut: 5px;
		min-height: 32px;
		padding: 0 var(--space-3);
		font-size: 12px;
	}
	.btn:disabled,
	.btn[aria-disabled='true'] {
		cursor: not-allowed;
	}
	.btn:disabled {
		color: var(--fg-subtle);
		--frame-bg: var(--bg-surface);
		--frame-border: var(--border);
	}
	.primary {
		--frame-bg: var(--accent);
		--frame-border: var(--accent);
		color: var(--fg-on-accent);
		font-weight: 700;
	}
	.primary:hover:not(:disabled) {
		--frame-bg: var(--accent-hover);
		--frame-border: var(--accent-hover);
		filter: drop-shadow(var(--glow, none));
	}
	.primary:disabled {
		--frame-bg: color-mix(in srgb, var(--accent) 22%, var(--bg-surface));
		--frame-border: color-mix(in srgb, var(--accent) 40%, var(--border));
		color: var(--fg-muted);
	}
	.secondary:hover:not(:disabled) {
		--frame-bg: var(--bg-hover);
		--frame-border: var(--fg-subtle);
	}
	.ghost {
		--frame-bg: transparent;
		--frame-border: transparent;
		color: var(--fg-muted);
	}
	.ghost:hover:not(:disabled) {
		--frame-bg: var(--bg-hover);
		--frame-border: var(--border);
		color: var(--fg);
	}
	.danger {
		--frame-bg: color-mix(in srgb, var(--ula-danger) 16%, var(--bg-surface));
		--frame-border: color-mix(in srgb, var(--danger) 60%, transparent);
		color: var(--danger);
	}
	.danger:hover:not(:disabled) {
		--frame-bg: color-mix(in srgb, var(--ula-danger) 26%, var(--bg-surface));
	}
	.success {
		--frame-bg: color-mix(in srgb, var(--ula-success) 16%, var(--bg-surface));
		--frame-border: color-mix(in srgb, var(--success) 60%, transparent);
		color: var(--success);
	}
	.success:hover:not(:disabled) {
		--frame-bg: color-mix(in srgb, var(--ula-success) 26%, var(--bg-surface));
	}
	.spinner {
		width: 14px;
		height: 14px;
		border: 2px solid currentColor;
		border-right-color: transparent;
		border-radius: 50%;
		animation: spin 0.7s linear infinite;
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	@media (forced-colors: active) {
		.btn {
			border: 1px solid ButtonText;
		}
		.btn:disabled {
			color: GrayText;
			border-color: GrayText;
		}
	}
</style>
