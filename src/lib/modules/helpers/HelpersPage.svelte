<script lang="ts">
	import { HELPERS } from '../../domain/helpers.ts';
	import Badge from '../../ui/Badge.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';
	import FeatureGate from '../FeatureGate.svelte';
	import HelperCatalog from './HelperCatalog.svelte';

	const built = HELPERS.filter((h) => h.status === 'implemented').length;
</script>

<PageHeader
	title="Helpers"
	description="Every action the agent takes goes through one of these single-purpose binaries. Least privilege first: Tier A before B, B before C."
>
	{#snippet meta()}<Badge mono>{built}/{HELPERS.length} built</Badge>{/snippet}
</PageHeader>

<FeatureGate feature="helpers_inventory" milestone="m3" compact>
	{#snippet children(source)}<HelperCatalog {source} />{/snippet}
</FeatureGate>
