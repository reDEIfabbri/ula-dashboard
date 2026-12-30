<script lang="ts">
	import { plannedHelpers } from '../../domain/helpers.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import Badge from '../../ui/Badge.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';
	import FeatureGate from '../FeatureGate.svelte';
	import HelperCatalog from './HelperCatalog.svelte';

	const catalog = $derived(daemon.helpers);
</script>

<PageHeader
	title="Helpers"
	description="Every action the agent takes goes through one of these single-purpose binaries. Least privilege first: Tier A before B, B before C."
>
	{#snippet meta()}{#if catalog}<Badge mono>{catalog.helpers.length} built · {plannedHelpers(catalog).length} planned</Badge>{/if}{/snippet}
</PageHeader>

<FeatureGate feature="helpers_inventory" milestone="m3" compact>
	{#snippet children(source)}<HelperCatalog {source} />{/snippet}
</FeatureGate>
