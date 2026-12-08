<script lang="ts">
	import { stateMeta } from '../domain/task-states.ts';
	import Badge from './Badge.svelte';

	let { state }: { state: string } = $props();
	const meta = $derived(stateMeta(state));
</script>

<Badge tone={meta.tone} dot pulse={meta.live} title={meta.description}><span class="visually-hidden">State:{' '}</span>{meta.label}</Badge>
