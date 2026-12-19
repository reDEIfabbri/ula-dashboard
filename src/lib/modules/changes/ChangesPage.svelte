<script lang="ts">
	import Card from '../../ui/Card.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';
	import FeatureGate from '../FeatureGate.svelte';
	import DownloadsLog from './DownloadsLog.svelte';
	import EtcHistory from './EtcHistory.svelte';
</script>

<PageHeader
	title="/etc history"
	description="Every root change is bracketed by sanitized git commits of /etc and the package manifest, so any task can be audited and rolled back. Every file the AI downloaded is listed below."
/>

<div class="stack">
	<FeatureGate feature="etc_history" milestone="m2">
		{#snippet children(source)}<EtcHistory {source} />{/snippet}
	</FeatureGate>

	<Card title="Downloads" subtitle="Files fetched by ula-fetch: where from, when, and for which task">
		<FeatureGate feature="fetch_log" milestone="m2" compact>
			{#snippet children(source)}<DownloadsLog {source} />{/snippet}
		</FeatureGate>
	</Card>
</div>
