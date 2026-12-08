<script lang="ts">
	import PageHeader from '../../ui/PageHeader.svelte';
	import FeatureGate from '../FeatureGate.svelte';
	import EtcHistory from './EtcHistory.svelte';
</script>

<PageHeader
	title="/etc history"
	description="Every root change is bracketed by sanitized git commits of /etc and the package manifest, so any task can be audited and rolled back."
/>

<FeatureGate feature="etc_history" milestone="m2">
	{#snippet children(source)}<EtcHistory {source} />{/snippet}
</FeatureGate>
