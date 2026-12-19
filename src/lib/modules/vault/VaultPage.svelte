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
	import BindSecretForm from './BindSecretForm.svelte';
	import Badge from '../../ui/Badge.svelte';
	import { bindingsByName, displayTarget, internalSecretNames } from '../../domain/vault-bindings.ts';
	import type { SecretBinding } from '../../api/index.ts';
	import { tick } from 'svelte';

	const names = $derived(daemon.snapshot?.secret_names ?? []);
	/** ulad ≥ 23da445: bindings are live and editable here; older builds only get the CLI note. */
	const canBind = $derived(daemon.has('vault_bind'));
	const byName = $derived(bindingsByName(daemon.snapshot?.secret_bindings));
	const internal = $derived(internalSecretNames(daemon.snapshot));
	let bindPreset = $state('');
	let unbinding = $state<string | null>(null);

	async function startBind(n: string) {
		bindPreset = n;
		await tick();
		document.getElementById('bind-target')?.focus();
	}

	async function unbind(b: SecretBinding) {
		unbinding = `${b.name}\u0000${b.target}`;
		await toasts.run('Remove binding', () => api.vault.unbind(b.name, b.target), `Unbound ${b.name} from ${displayTarget(b.target)}`);
		unbinding = null;
		await daemon.refresh();
	}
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
						{@const bound = byName.get(n) ?? []}
						<li>
							<div class="secret-row">
								<Icon name="lock" size={15} />
								<code class="handle">{`{{ULA_SECRET:${n}}}`}</code>
								{#if internal.has(n)}
									<Badge title="LLM credential: ulad uses it itself and never writes it into /etc, so it cannot be bound">brain key</Badge>
								{:else if canBind && !bound.length}
									<Badge tone="warning" title="ula-etc-patch refuses secrets without a binding, so this one cannot be written into any /etc file">unbound</Badge>
									<Button variant="ghost" size="sm" onclick={() => startBind(n)}>Bind…<span class="visually-hidden">{' '}{n}</span></Button>
								{/if}
								<button class="rm" type="button" aria-label="Remove {n}" aria-haspopup="dialog" onclick={() => { removing = n; confirmOpen = true; }}><Icon name="trash" size={15} /></button>
							</div>
							{#if canBind && bound.length}
								<ul class="bindings" aria-label="Bindings of {n}">
									{#each bound as b (b.target)}
										<li>
											<span class="b-target mono" title="Target file (glob) under /etc">{displayTarget(b.target)}</span>
											<span class="b-ssid">SSID <strong>{b.ssid}</strong></span>
											{#if b.domain}<span class="b-domain mono" title="EAP server domain the profile must pin">EAP {b.domain}</span>{/if}
											<Button variant="ghost" size="sm" icon="x" loading={unbinding === `${b.name}\u0000${b.target}`} disabled={unbinding !== null} onclick={() => unbind(b)}>
												Unbind<span class="visually-hidden">{' '}{n} from {displayTarget(b.target)}</span>
											</Button>
										</li>
									{/each}
								</ul>
							{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<EmptyState icon="key" title="Vault is empty">Add a secret, then reference it by name in a goal.</EmptyState>
			{/if}
			<p class="note bind">
				<Icon name="alert" size={14} />
				{#if canBind}
					<span>A secret goes into an <code>/etc</code> file only through a binding: a target file and the exact Wi-Fi SSID. An unbound secret cannot be written anywhere.</span>
				{:else}
					<span>Wi-Fi/EAP secrets must be bound to a profile and SSID before use: <code>ula secret bind …</code> (this ulad cannot bind from the browser yet).</span>
				{/if}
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

		{#if canBind}
			<Card title="Bind a secret" subtitle="Where a secret may be written, and for which Wi-Fi network">
				<BindSecretForm {names} {internal} bind:preset={bindPreset} />
			</Card>
		{/if}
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
	{#if canBind && removing && byName.get(removing)?.length}
		{@const count = byName.get(removing)?.length ?? 0}
		<p>Its {count} {count === 1 ? 'binding is' : 'bindings are'} removed too.</p>
	{/if}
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
	.secrets > li {
		display: grid;
		gap: var(--space-1);
		padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
		border-left: 2px solid color-mix(in srgb, var(--accent-2) 60%, transparent);
		background: var(--bg-raised);
		color: var(--accent-2);
	}
	.secret-row {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}
	.bindings {
		list-style: none;
		margin: 0 0 var(--space-1);
		padding: 0 0 0 calc(15px + var(--space-3));
		display: grid;
		gap: 2px;
	}
	.bindings li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-1) var(--space-3);
		font: var(--text-caption);
		color: var(--fg-muted);
	}
	.b-target {
		flex: 1 1 16rem;
		min-width: 0;
		overflow-wrap: anywhere;
		color: var(--fg);
		font-size: 12px;
	}
	.b-ssid strong {
		color: var(--fg);
	}
	.secrets > li:hover {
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
