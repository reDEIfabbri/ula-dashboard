<script lang="ts">
	import { api } from '../../api/index.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import { toasts } from '../../stores/toasts.svelte.ts';
	import Button from '../../ui/Button.svelte';
	import Card from '../../ui/Card.svelte';
	import CodeBlock from '../../ui/CodeBlock.svelte';
	import ConfirmDialog from '../../ui/ConfirmDialog.svelte';
	import EmptyState from '../../ui/EmptyState.svelte';
	import Field from '../../ui/Field.svelte';
	import Icon from '../../ui/Icon.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';
	import FeatureGate from '../FeatureGate.svelte';
	import DlpLayers from './DlpLayers.svelte';

	const names = $derived(daemon.snapshot?.secret_names ?? []);
	const NAME_RE = /^[a-zA-Z0-9_.-]{1,64}$/;

	let name = $state('');
	let value = $state('');
	let saving = $state(false);
	let removing = $state<string | null>(null);
	let confirmOpen = $state(false);
	const nameValid = $derived(NAME_RE.test(name));

	async function add(e: SubmitEvent) {
		e.preventDefault();
		if (!nameValid || !value) return;
		saving = true;
		const ok = await toasts.run('Store secret', () => api.vault.set(name, value).then(() => true), `Stored ${name}; DLP automaton reloaded`);
		value = ''; // never keep the value around, success or not
		saving = false;
		if (ok) {
			name = '';
			await daemon.refresh();
		}
	}

	async function remove() {
		if (!removing) return;
		const n = removing;
		await toasts.run('Remove secret', () => api.vault.remove(n), `Removed ${n}`);
		await daemon.refresh();
	}
</script>

<PageHeader
	title="Vault & DLP"
	description="Secrets are write-only. The agent only ever sees opaque handles like {'{{ULA_SECRET:wifi_psk}}'}; root helpers inject the value in memory, so values never reach the AI."
/>

<div class="grid-2">
	<div class="stack">
		<Card title="Stored handles" subtitle="/var/lib/ula/secrets.vault · 0600 ulad · not encrypted">
			<p class="note">Protected by file permissions; root can read it.</p>
			{#if names.length}
				<ul class="secrets">
					{#each names as n (n)}
						<li>
							<Icon name="lock" size={15} />
							<code class="handle">{`{{ULA_SECRET:${n}}}`}</code>
							<button class="rm" type="button" aria-label="Remove {n}" aria-haspopup="dialog" onclick={() => { removing = n; confirmOpen = true; }}><Icon name="trash" size={15} /></button>
						</li>
					{/each}
				</ul>
			{:else}
				<EmptyState icon="key" title="Vault is empty">Add a secret, then reference it by name in a goal.</EmptyState>
			{/if}
			<p class="note bind">
				<Icon name="alert" size={14} />
				<span>Wi-Fi/EAP secrets must be bound to a profile and SSID before use: <code>ula secret bind …</code></span>
			</p>
		</Card>

		<Card title="Add secret">
			<form class="stack" onsubmit={add} autocomplete="off">
				<Field
					id="sec-name"
					label="Handle name"
					required
					hint="Letters, digits, _ . - (max 64)"
					error={name !== '' && !nameValid ? 'Invalid name: use only letters, digits, _ . - (max 64).' : undefined}
				>
					<input
						id="sec-name"
						class="mono"
						bind:value={name}
						placeholder="wifi_psk"
						required
						aria-invalid={name !== '' && !nameValid}
						aria-describedby="sec-name-hint"
						spellcheck="false"
					/>
				</Field>
				<Field id="sec-val" label="Value" required hint="Sent once over loopback, never echoed back, never logged.">
					<input id="sec-val" type="password" bind:value={value} autocomplete="new-password" required aria-describedby="sec-val-hint" />
				</Field>
				<div class="row">
					<Button variant="primary" type="submit" icon="lock" loading={saving} disabled={!nameValid || !value}>Store in vault</Button>
				</div>
			</form>
			{#snippet footer()}
				Prefer the CLI on shared screens:
				<CodeBlock code={"read -rs V && printf '%s' \"$V\" | ula secret set --stdin wifi_psk"} />
				<p class="note">No sudo: as a member of <code>ula-operator</code>, the CLI talks to <code>operator.sock</code>.</p>
			{/snippet}
		</Card>
	</div>

	<Card title="5-layer leak shield" subtitle="Why plaintext never reaches the LLM, logs, recordings or this page">
		<FeatureGate feature="dlp_status" milestone="m2" compact>
			{#snippet children(source)}<DlpLayers {source} />{/snippet}
		</FeatureGate>
	</Card>
</div>

<ConfirmDialog
	bind:open={confirmOpen}
	title="Remove {removing}?"
	confirmLabel="Remove"
	tone="danger"
	onconfirm={remove}
>
	<p>Tasks and recipes that reference <code>{`{{ULA_SECRET:${removing}}}`}</code> will fail until it is re-added.</p>
</ConfirmDialog>

<style>
	.note {
		font: var(--text-caption);
		color: var(--fg-muted);
		margin: 0 0 var(--space-3);
	}
	.note.bind {
		display: flex;
		gap: var(--space-2);
		align-items: baseline;
		margin: var(--space-3) 0 0;
	}
	.secrets {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
	}
	.secrets li {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
		border-left: 2px solid color-mix(in srgb, var(--accent-2) 60%, transparent);
		background: var(--bg-raised);
		color: var(--accent-2);
	}
	.secrets li:hover {
		background: var(--bg-hover);
	}
	.handle {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
		color: var(--fg);
	}
	.rm {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		background: none;
		border: 1px solid transparent;
		color: var(--fg-muted);
		cursor: pointer;
	}
	.rm:hover {
		color: var(--danger);
		border-color: color-mix(in srgb, var(--danger) 50%, transparent);
		background: var(--danger-soft);
	}
</style>
