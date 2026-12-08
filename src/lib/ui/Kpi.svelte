<script lang="ts">
	import Icon from './Icon.svelte';
	import type { IconName } from './icons.ts';
	import type { Tone } from '../domain/task-states.ts';

	let { label, value, hint, icon, tone = 'neutral', href }: {
		label: string;
		value: string | number;
		hint?: string;
		icon: IconName;
		tone?: Tone;
		href?: string;
	} = $props();
</script>

<!-- Label is read before the value ("Running: 3") so links/regions make sense out of context. -->
<svelte:element this={href ? 'a' : 'div'} class="kpi frame {tone}" {href}>
	<div class="icon" aria-hidden="true"><Icon name={icon} size={18} /></div>
	<div class="text">
		<div class="label">{label}<span class="visually-hidden">:</span></div>
		<div class="value">{value}</div>
		{#if hint}<div class="hint">{hint}</div>{/if}
	</div>
	<span class="bar" aria-hidden="true"></span>
</svelte:element>

<style>
	.kpi {
		--cut: var(--cut-md);
		--c: var(--fg-muted);
		--bg: var(--bg-raised);
		--frame-bg: var(--bg-surface);
		--frame-border: var(--border);
		display: flex;
		gap: var(--space-3);
		align-items: flex-start;
		padding: var(--space-4);
		padding-left: calc(var(--space-4) + 3px);
		color: var(--fg);
		text-decoration: none;
	}
	a.kpi:hover {
		--frame-border: var(--border-strong);
		--frame-bg: var(--bg-raised);
	}
	.info { --c: var(--info); --bg: var(--info-soft); }
	.success { --c: var(--success); --bg: var(--success-soft); }
	.warning { --c: var(--warning); --bg: var(--warning-soft); }
	.danger { --c: var(--danger); --bg: var(--danger-soft); }
	.accent { --c: var(--accent-2); --bg: var(--accent-2-soft); }
	/* status rail on the left edge */
	.bar {
		position: absolute;
		left: 1px;
		top: calc(var(--cut) + 2px);
		bottom: 1px;
		width: 3px;
		background: var(--c);
	}
	.icon {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border: 1px solid color-mix(in srgb, var(--c) 40%, transparent);
		background: var(--bg);
		color: var(--c);
		clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
	}
	.text {
		display: flex;
		flex-direction: column;
	}
	.value {
		order: 1;
		font: 700 28px/32px var(--font-display);
		font-variant-numeric: tabular-nums;
	}
	.label {
		order: 2;
		font: var(--text-label);
		font-size: 11.5px;
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
		color: var(--fg-muted);
	}
	.hint {
		order: 3;
		font: var(--text-caption);
		color: var(--fg-subtle);
		margin-top: 2px;
	}
	@media (forced-colors: active) {
		.bar { forced-color-adjust: none; background: CanvasText; }
	}
</style>
