<script lang="ts">
	import { api, type SecretBinding } from '../../api/index.ts';
	import { BIND_NAME_MAX, displayTarget, normalizeTarget, validateBinding } from '../../domain/vault-bindings.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import { toasts } from '../../stores/toasts.svelte.ts';
	import Button from '../../ui/Button.svelte';
	import Field from '../../ui/Field.svelte';

	/** `preset` pre-selects a secret (e.g. from an "unbound" row); `internal` are ulad's own secrets. */
	let { names, internal, preset = $bindable('') }: { names: string[]; internal: ReadonlySet<string>; preset?: string } = $props();

	let name = $state('');
	let target = $state('');
	let ssid = $state('');
	let domain = $state('');
	let saving = $state(false);
	let submitted = $state(false);
	let serverError = $state<string | null>(null);

	$effect(() => {
		if (preset) {
			name = preset;
			preset = '';
		}
	});

	/** ulad's own secrets (LLM credentials) cannot be bound: ulad refuses them. */
	const eligible = $derived(names.filter((n) => n.length <= BIND_NAME_MAX && !internal.has(n)));
	const draft = $derived<SecretBinding>({ name, target: target.trim(), ssid, ...(domain.trim() ? { domain: domain.trim() } : {}) });
	const errors = $derived(validateBinding(draft));
	const valid = $derived(Object.keys(errors).length === 0);
	/** Show a field's error once it has input, or after a submit attempt. */
	const shown = (field: keyof SecretBinding, value: string) => (submitted || value !== '' ? errors[field] : undefined);

	async function bind(e: SubmitEvent) {
		e.preventDefault();
		submitted = true;
		serverError = null;
		if (!valid) return;
		saving = true;
		try {
			const b = await api.vault.bind(draft);
			toasts.push('success', `Bound ${b.name} to ${displayTarget(b.target)} (SSID ${b.ssid})`);
			target = ssid = domain = '';
			submitted = false;
			await daemon.refresh();
		} catch (err) {
			// ulad's 400/404 text says exactly what is wrong; show it next to the form.
			serverError = err instanceof Error ? err.message : String(err);
		} finally {
			saving = false;
		}
	}
</script>

<form class="stack" onsubmit={bind} autocomplete="off" novalidate>
	<Field id="bind-name" label="Secret" required error={shown('name', name)} hint={names.some((n) => n.length > BIND_NAME_MAX) ? `Names longer than ${BIND_NAME_MAX} characters cannot be bound.` : 'LLM provider keys are not listed: ulad uses them itself.'}>
		<select id="bind-name" class="mono" bind:value={name} required aria-invalid={!!shown('name', name)} aria-describedby="bind-name-hint">
			<option value="" disabled>Choose a secret</option>
			{#each eligible as n (n)}<option value={n}>{n}</option>{/each}
		</select>
	</Field>
	<Field id="bind-target" label="Target file under /etc" required error={shown('target', target)} hint="Path or glob, e.g. NetworkManager/system-connections/Home.nmconnection">
		<div class="prefixed">
			<span class="prefix mono" aria-hidden="true">/etc/</span>
			<input
				id="bind-target"
				class="mono"
				bind:value={target}
				onblur={() => (target = normalizeTarget(target.trim()))}
				placeholder="NetworkManager/system-connections/Home.nmconnection"
				required
				spellcheck="false"
				aria-invalid={!!shown('target', target)}
				aria-describedby="bind-target-hint"
			/>
		</div>
	</Field>
	<Field id="bind-ssid" label="Wi-Fi network (SSID)" required error={shown('ssid', ssid)} hint="Exact network name; the secret goes only into a profile for this SSID.">
		<input id="bind-ssid" bind:value={ssid} required spellcheck="false" aria-invalid={!!shown('ssid', ssid)} aria-describedby="bind-ssid-hint" />
	</Field>
	<Field id="bind-domain" label="EAP server domain (enterprise Wi-Fi)" error={shown('domain', domain)} hint="Leave empty for WPA-PSK. For EAP, the profile must pin this RADIUS server domain.">
		<input id="bind-domain" class="mono" bind:value={domain} placeholder="radius.example.org" spellcheck="false" aria-invalid={!!shown('domain', domain)} aria-describedby="bind-domain-hint" />
	</Field>
	{#if serverError}
		<p class="server-error" role="alert"><span class="visually-hidden">Error:{' '}</span>ulad refused the binding: {serverError}</p>
	{/if}
	<div class="row">
		<Button variant="primary" type="submit" icon="key" loading={saving} disabled={!eligible.length}>Bind secret</Button>
	</div>
</form>

<style>
	select {
		width: 100%;
	}
	.prefixed {
		display: flex;
		align-items: stretch;
	}
	.prefix {
		display: grid;
		place-items: center;
		padding: 0 var(--space-2);
		border: 1px solid var(--border);
		border-right: 0;
		background: var(--bg-sunken);
		color: var(--fg-subtle);
		font-size: 12.5px;
	}
	.prefixed input {
		flex: 1;
		min-width: 0;
	}
	.server-error {
		margin: 0;
		font: var(--text-caption);
		color: var(--danger);
	}
</style>
