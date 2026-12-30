<script lang="ts">
	import type { HelperTier } from '../api/types.ts';
	import Badge from './Badge.svelte';

	let { tier }: { tier: HelperTier } = $props();
	const TITLES: Record<HelperTier, string> = {
		core: 'Core binary',
		ulad: 'Run by ulad itself, not by the worker',
		A: 'Tier A — unprivileged, zero UID 0, zero setcap',
		B: 'Tier B — zero-root scoped capability + Landlock + seccomp',
		C: 'Tier C — narrow single-purpose UID 0 helper with git rollback'
	};
</script>

<Badge tone={tier === 'core' || tier === 'ulad' ? 'neutral' : (`tier-${tier.toLowerCase()}` as 'tier-a')} mono title={TITLES[tier]}>
	{tier === 'core' || tier === 'ulad' ? tier.toUpperCase() : `TIER ${tier}`}
</Badge>
