<script lang="ts">
	import type { QuotaStatus, UlaApi } from '../../api/index.ts';
	import Badge from '../../ui/Badge.svelte';
	import { clockTime, relativeTime } from '../../util/format.ts';

	let { source }: { source: UlaApi } = $props();
	let quota = $state<QuotaStatus | null>(null);

	$effect(() => {
		const src = source;
		const load = () => src.brain.quota().then((q) => (quota = q), () => {});
		void load();
		const t = setInterval(load, 15000);
		return () => clearInterval(t);
	});

	const TONE = { active: 'success', standby: 'neutral', exhausted: 'accent', unavailable: 'danger' } as const;
</script>

{#if quota}
	<ol class="chain">
		{#each quota.chain as link, i (i)}
			{@const pct = link.limit ? Math.min(100, Math.round(((link.used ?? 0) / link.limit) * 100)) : null}
			<li class={link.state}>
				<span class="n"><span class="visually-hidden">Failover position{' '}</span>{i + 1}</span>
				<div class="body">
					<div class="row">
						<strong class="mono">{link.backend}</strong>
						{#if link.provider}<span class="muted mono">{link.provider}</span>{/if}
						<Badge tone={TONE[link.state]} dot>{link.state}</Badge>
					</div>
					{#if link.model}<div class="muted small mono">{link.model}</div>{/if}
					{#if pct !== null}
						<div
							class="meter"
							role="meter"
							aria-valuenow={pct}
							aria-valuemin={0}
							aria-valuemax={100}
							aria-valuetext="{pct}% used, {link.used} of {link.limit}"
							aria-label="{link.backend}{link.provider ? ` ${link.provider}` : ''} quota used"
						>
							<span style:width="{pct}%"></span>
						</div>
						<div class="muted small">
							{link.used}/{link.limit} {link.window ? `· ${link.window}` : ''}
							{#if link.resets_at}· resets {relativeTime(link.resets_at)} ({clockTime(link.resets_at)}){/if}
						</div>
					{/if}
				</div>
			</li>
		{/each}
	</ol>
	{#if quota.paused_tasks.length}
		<p class="muted small">Paused until reset: {quota.paused_tasks.join(', ')}</p>
	{/if}
{/if}

<style>
	.chain {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: var(--space-2);
	}
	li {
		display: flex;
		gap: var(--space-3);
		padding: var(--space-3);
		border: 1px solid var(--border);
		border-left: 3px solid var(--border-strong);
		background: var(--bg-raised);
	}
	li.active {
		border-color: color-mix(in srgb, var(--success) 40%, var(--border));
		border-left-color: var(--success);
	}
	li.exhausted {
		border-left-color: var(--accent-2);
	}
	li.unavailable {
		border-left-color: var(--danger);
	}
	li.exhausted {
		opacity: 0.85;
	}
	.n {
		width: 22px;
		height: 22px;
		flex-shrink: 0;
		display: grid;
		place-items: center;
		background: var(--bg-active);
		font: var(--text-badge);
		font-weight: 600;
	}
	.body {
		flex: 1;
		display: grid;
		gap: 4px;
		min-width: 0;
	}
	.small {
		font: var(--text-caption);
	}
	/* segmented HUD gauge */
	.meter {
		height: 8px;
		background: var(--bg-active);
		border: 1px solid var(--border);
		overflow: hidden;
	}
	.meter span {
		display: block;
		height: 100%;
		background:
			repeating-linear-gradient(90deg, transparent 0 6px, var(--bg-raised) 6px 8px),
			var(--accent);
	}
	.exhausted .meter span {
		background:
			repeating-linear-gradient(90deg, transparent 0 6px, var(--bg-raised) 6px 8px),
			var(--accent-2);
	}
	@media (forced-colors: active) {
		.meter span { forced-color-adjust: none; background: CanvasText; }
	}
</style>
