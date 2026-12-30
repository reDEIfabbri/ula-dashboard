<script lang="ts">
	import type { Snippet } from 'svelte';
	import { api, preview, type FeatureId, type UlaApi } from '../api/index.ts';
	import { MILESTONES, type MilestoneId } from '../domain/roadmap.ts';
	import { daemon } from '../stores/daemon.svelte.ts';
	import Icon from '../ui/Icon.svelte';

	/**
	 * Renders `children(source, isPreview)`.
	 * - Feature advertised by ulad → live API.
	 * - Not yet → mock data + an explicit "planned" banner, so the full-spec UI can be
	 *   designed, reviewed and tested today and goes live with zero UI changes.
	 * - Not known yet (connecting, or ulad is offline) → no data: sample data must never
	 *   appear without its banner, or arrive late and replace the real answer.
	 */
	let { feature, milestone, children, compact = false }: {
		feature: FeatureId;
		milestone: MilestoneId;
		children: Snippet<[UlaApi, boolean]>;
		compact?: boolean;
	} = $props();

	const live = $derived(daemon.has(feature));
	const source = $derived(live ? api : preview());
	const m = $derived(MILESTONES[milestone]);
</script>

{#if !daemon.capabilities}
	<p class="muted" role="status">Waiting for ulad…</p>
{:else}
{#if !live}
	<div class="banner" class:compact role="note">
		<span class="ic" aria-hidden="true"><Icon name="layers" size={16} /></span>
		<div>
			<strong>Preview · planned for {m.label}</strong>
			{#if !compact}
				<span>{m.title}. ulad doesn't expose <code>{feature}</code> yet; the data below is illustrative.</span>
			{/if}
		</div>
	</div>
{/if}

<div class:preview={!live}>
	{@render children(source, !live)}
</div>
{/if}

<style>
	.banner {
		position: relative;
		display: flex;
		gap: var(--space-3);
		align-items: flex-start;
		padding: var(--space-3) var(--space-4) var(--space-3) calc(var(--space-4) + 6px);
		margin-bottom: var(--space-4);
		border: 1px dashed color-mix(in srgb, var(--accent-2) 60%, transparent);
		background:
			repeating-linear-gradient(-45deg, transparent 0 10px, color-mix(in srgb, var(--ula-quota) 5%, transparent) 10px 20px),
			var(--accent-2-soft);
		color: var(--accent-2);
	}
	/* simulation rail */
	.banner::before {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		width: 4px;
		background: var(--accent-2);
	}
	.banner.compact {
		padding-top: 6px;
		padding-bottom: 6px;
		margin-bottom: var(--space-3);
	}
	.ic {
		display: grid;
		margin-top: 1px;
	}
	.banner div {
		display: grid;
		gap: 2px;
	}
	strong {
		font: var(--text-label);
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
	}
	span {
		font: var(--text-caption);
		color: var(--fg-muted);
	}
	code {
		color: var(--fg);
	}
	.preview {
		position: relative;
	}
</style>
