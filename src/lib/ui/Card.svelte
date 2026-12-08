<script lang="ts">
	import type { Snippet } from 'svelte';

	let { title, subtitle, actions, padded = true, children, footer }: {
		title?: string;
		subtitle?: string;
		actions?: Snippet;
		padded?: boolean;
		children: Snippet;
		footer?: Snippet;
	} = $props();

	const uid = $props.id();
</script>

<section class="card frame" aria-labelledby={title ? `${uid}-title` : undefined}>
	{#if title || actions}
		<header>
			<div>
				{#if title}<h2 id="{uid}-title">{title}</h2>{/if}
				{#if subtitle}<p class="sub">{subtitle}</p>{/if}
			</div>
			{#if actions}<div class="actions">{@render actions()}</div>{/if}
		</header>
	{/if}
	<div class="body" class:padded>{@render children()}</div>
	{#if footer}<footer>{@render footer()}</footer>{/if}
	<span class="corner" aria-hidden="true"></span>
</section>

<style>
	.card {
		--cut: var(--cut-lg);
		--frame-bg: var(--bg-surface);
		--frame-border: var(--border);
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-4) var(--space-5) var(--space-3) calc(var(--space-5) + 4px);
		border-bottom: 1px solid var(--border);
		position: relative;
	}
	/* header wash, clipped to the chamfer so it never fills the cut corner */
	header::before {
		content: '';
		position: absolute;
		inset: 1px 1px 0;
		z-index: -1;
		background: linear-gradient(90deg, color-mix(in srgb, var(--ula-primary) 8%, transparent), transparent 60%);
		clip-path: polygon(calc(var(--cut) - 1px) 0, 100% 0, 100% 100%, 0 100%, 0 calc(var(--cut) - 1px));
	}
	h2 {
		position: relative;
		font: var(--text-heading);
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	/* Argent tick before each card title */
	h2::before {
		content: '';
		position: absolute;
		left: -12px;
		top: 4px;
		bottom: 4px;
		width: 3px;
		background: var(--accent);
	}
	.sub {
		font: var(--text-caption);
		color: var(--fg-muted);
		margin-top: 2px;
	}
	.actions {
		display: flex;
		gap: var(--space-2);
	}
	.body {
		min-width: 0;
	}
	.padded {
		padding: var(--space-4) var(--space-5) var(--space-5);
	}
	footer {
		border-top: 1px solid var(--border);
		padding: var(--space-3) var(--space-5);
		font: var(--text-caption);
		color: var(--fg-muted);
	}
	/* Argent highlight along the bottom-right chamfer edge */
	.corner {
		position: absolute;
		right: 0;
		bottom: 0;
		width: var(--cut);
		height: var(--cut);
		background: linear-gradient(
			135deg,
			transparent 0 calc(50% - 1.5px),
			var(--accent) calc(50% - 1.5px) calc(50% + 1px),
			transparent calc(50% + 1px)
		);
		pointer-events: none;
	}
	@media (forced-colors: active) {
		h2::before,
		.corner {
			display: none;
		}
	}
</style>
