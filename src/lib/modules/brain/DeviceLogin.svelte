<script lang="ts">
	import type { DeviceCodeFlow, UlaApi } from '../../api/index.ts';
	import { toasts } from '../../stores/toasts.svelte.ts';
	import Button from '../../ui/Button.svelte';
	import Field from '../../ui/Field.svelte';

	let { source }: { source: UlaApi } = $props();
	let provider = $state('gemini');
	let flow = $state<DeviceCodeFlow | null>(null);
	let polling = $state(false);

	async function start() {
		flow = (await toasts.run('Device login', () => source.brain.startDeviceLogin(provider))) ?? null;
		if (!flow) return;
		polling = true;
		const tick = async () => {
			if (!flow || flow.state !== 'pending') {
				polling = false;
				if (flow?.state === 'approved') toasts.push('success', `${provider} linked`, 'Refresh token stored in /etc/ula/secrets.vault');
				return;
			}
			flow = (await source.brain.pollDeviceLogin(provider).catch(() => flow)) ?? flow;
			setTimeout(tick, (flow?.interval_s ?? 5) * 1000);
		};
		setTimeout(tick, flow.interval_s * 1000);
	}
</script>

<div class="stack">
	<div class="row end">
		<Field id="oauth-provider" label="Provider">
			<select id="oauth-provider" bind:value={provider}>
				<option value="gemini">Google (Gemini)</option>
				<option value="openai">OpenAI</option>
				<option value="anthropic">Anthropic</option>
			</select>
		</Field>
		<Button icon="key" onclick={start} loading={polling}>Start device login</Button>
	</div>
	{#if flow}
		<div class="code-box" class:ok={flow.state === 'approved'}>
			<div class="muted small">Open <a href={flow.verification_uri} target="_blank" rel="noreferrer noopener">{flow.verification_uri}<span class="visually-hidden">{' '}(opens in a new tab)</span></a> on any device and enter</div>
			<div class="user-code mono"><span aria-hidden="true">{flow.user_code}</span><span class="visually-hidden">User code: {flow.user_code.split('').join(' ')}</span></div>
			<div class="muted small"><span role="status">State: <strong>{flow.state}</strong></span> · RFC 8628. Tokens are refreshed inside ulad only, never exposed to UID ula.</div>
		</div>
	{/if}
</div>

<style>
	.end {
		align-items: flex-end;
	}
	.small {
		font: var(--text-caption);
	}
	.code-box {
		display: grid;
		gap: var(--space-2);
		justify-items: center;
		text-align: center;
		padding: var(--space-5);
		border: 1px dashed var(--border-strong);
		background: var(--bg-sunken);
	}
	.code-box.ok {
		border-color: var(--success);
	}
	.user-code {
		font-size: 28px;
		letter-spacing: 0.18em;
		font-weight: 600;
	}
</style>
