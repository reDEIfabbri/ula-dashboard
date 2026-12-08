<script lang="ts">
	import FeatureGate from '../FeatureGate.svelte';
	import DoctorView from './DoctorView.svelte';
</script>

<FeatureGate feature="doctor" milestone="m5">
	{#snippet children(source)}<DoctorView {source} />{/snippet}
</FeatureGate>
