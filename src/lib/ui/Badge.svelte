<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Tone } from '../domain/task-states.ts';

	let { tone = 'neutral', dot = false, pulse = false, mono = false, title, children }: {
		tone?: Tone | 'tier-a' | 'tier-b' | 'tier-c';
		dot?: boolean;
		pulse?: boolean;
		mono?: boolean;
		title?: string;
		children: Snippet;
	} = $props();
</script>

<span class="badge {tone}" class:mono {title}>
	{#if dot}<span class="dot" class:pulse></span>{/if}
	{@render children()}
</span>

<style>
	.badge {
		--c: var(--fg-muted);
		--bg: var(--bg-active);
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 22px;
		padding: 0 8px;
		border: 1px solid color-mix(in srgb, var(--c) 40%, transparent);
		border-radius: var(--radius-sm);
		font: var(--text-label);
		font-size: 11px;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--c);
		background: var(--bg);
		white-space: nowrap;
	}
	.mono {
		font: var(--text-badge);
		letter-spacing: 0;
		text-transform: none;
	}
	.info { --c: var(--info); --bg: var(--info-soft); }
	.success { --c: var(--success); --bg: var(--success-soft); }
	.warning { --c: var(--warning); --bg: var(--warning-soft); }
	.danger { --c: var(--danger); --bg: var(--danger-soft); }
	.accent { --c: var(--accent-2); --bg: var(--accent-2-soft); }
	.tier-a { --c: var(--tier-a); --bg: var(--tier-a-soft); }
	.tier-b { --c: var(--tier-b); --bg: var(--tier-b-soft); }
	.tier-c { --c: var(--tier-c); --bg: var(--tier-c-soft); }
	.dot {
		width: 6px;
		height: 6px;
		background: var(--c);
		transform: rotate(45deg);
	}
	.pulse {
		animation: pulse 1.6s ease-in-out infinite;
	}
	@keyframes pulse {
		0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--c) 60%, transparent); }
		50% { box-shadow: 0 0 0 4px transparent; }
	}
	@media (forced-colors: active) {
		.badge { border-color: CanvasText; }
		.dot { forced-color-adjust: none; background: CanvasText; }
	}
</style>
