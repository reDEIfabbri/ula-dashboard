<script lang="ts">
	import { api, type BrainConfig } from '../../api/index.ts';
	import { CLI_PRESETS, PROVIDERS, isFreeModel, type ProviderPreset } from '../../domain/providers.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import { toasts } from '../../stores/toasts.svelte.ts';
	import Badge from '../../ui/Badge.svelte';
	import Button from '../../ui/Button.svelte';
	import Card from '../../ui/Card.svelte';
	import Field from '../../ui/Field.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';
	import FeatureGate from '../FeatureGate.svelte';
	import DeviceLogin from './DeviceLogin.svelte';
	import QuotaChain from './QuotaChain.svelte';
	import { rovingKeydown } from '../../ui/a11y.ts';

	const current = $derived(daemon.snapshot?.brain);
	const currentPresetId = $derived(
		current ? (current.backend === 'http_api' ? current.provider : current.backend) ?? current.backend : undefined
	);

	let selectedId = $state<string | null>(null);
	const sel = $derived(PROVIDERS.find((p) => p.id === (selectedId ?? currentPresetId)) ?? PROVIDERS[0]!);

	// form state, re-seeded when the selection changes
	let model = $state('');
	let baseUrl = $state('');
	let apiKey = $state('');
	let strictLocal = $state(false);
	let cliPreset = $state('claude');
	let cliBinary = $state('');
	let cliArgs = $state('');
	let saving = $state(false);

	$effect(() => {
		const p = sel;
		const isCurrent = p.id === currentPresetId;
		model = (isCurrent && current?.model) || '';
		baseUrl = (isCurrent && current?.base_url) || p.baseUrl || '';
		strictLocal = isCurrent ? !!current?.strict_local_llm : !!p.strictLocal;
		apiKey = '';
		const cp = CLI_PRESETS.find((c) => c.binary === current?.cli_binary) ?? CLI_PRESETS.find((c) => c.id === 'claude')!;
		cliPreset = cp.id;
		cliBinary = (isCurrent && current?.cli_binary) || cp.binary;
		cliArgs = ((isCurrent && current?.cli_args) || cp.args).map((a) => (a === '' || /\s/.test(a) ? `"${a}"` : a)).join(' ');
	});

	function applyCliPreset() {
		const cp = CLI_PRESETS.find((c) => c.id === cliPreset);
		if (!cp) return;
		cliBinary = cp.binary;
		cliArgs = cp.args.map((a) => (a === '' || /\s/.test(a) ? `"${a}"` : a)).join(' ');
	}

	const parseArgs = (raw: string) => [...raw.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? '');

	const keyPresent = (p: ProviderPreset) => !!current?.provider_keys?.[p.id];

	async function save(e: SubmitEvent) {
		e.preventDefault();
		const p = sel;
		const cfg: Partial<BrainConfig> & Pick<BrainConfig, 'backend'> = { backend: p.backend, strict_local_llm: strictLocal };
		if (p.backend === 'http_api' || p.backend === 'local_lan') {
			Object.assign(cfg, { provider: p.id, model, base_url: baseUrl });
			if (apiKey) cfg.api_key = apiKey;
		} else if (p.backend === 'cli_bridge') {
			Object.assign(cfg, { cli_binary: cliBinary, cli_args: parseArgs(cliArgs) });
		}
		saving = true;
		const r = await toasts.run('Save brain', () => api.brain.configure(cfg), `Brain switched to ${p.label}`);
		saving = false;
		apiKey = '';
		if (r) await daemon.refresh();
	}
</script>

<PageHeader
	title="Brain"
	description="The LLM only ever plans. It runs inside ulad (GID ula-net), sees DLP-scrubbed context, and never touches the worker, the vault or the network directly."
>
	{#snippet meta()}
		{#if current}<Badge tone="success" dot mono>{current.backend}{current.provider ? ` · ${current.provider}` : ''}</Badge>{/if}
	{/snippet}
</PageHeader>

<div class="layout">
	<div class="stack">
		<!-- Choosing a card only selects what to configure below; nothing is applied until "Apply to ulad". -->
		<!-- svelte-ignore a11y_interactive_supports_focus -->
		<div class="providers" role="radiogroup" aria-label="LLM backend to configure" onkeydown={(e) => rovingKeydown(e, '[role="radio"]')}>
			{#each PROVIDERS as p (p.id)}
				{@const checked = sel.id === p.id}
				<button
					type="button"
					role="radio"
					aria-checked={checked}
					tabindex={checked ? 0 : -1}
					aria-labelledby="prov-{p.id}-name prov-{p.id}-active"
					aria-describedby="prov-{p.id}-blurb prov-{p.id}-key"
					class="provider"
					class:selected={checked}
					onclick={() => (selectedId = p.id)}
				>
					<span class="row between">
						<strong id="prov-{p.id}-name">{p.label}</strong>
						<span id="prov-{p.id}-active">{#if p.id === currentPresetId}<Badge tone="success" dot>active</Badge>{/if}</span>
					</span>
					<span class="muted" id="prov-{p.id}-blurb">{p.blurb}</span>
					<span id="prov-{p.id}-key">
						{#if p.vaultKey}
							<span class="key" class:ok={keyPresent(p)}>{keyPresent(p) ? '● key in vault' : '○ no key'} <code>{p.vaultKey}</code></span>
						{/if}
					</span>
				</button>
			{/each}
		</div>

		<Card title="Configure {sel.label}" subtitle={sel.backend === 'oauth_device' ? 'RFC 8628 device authorization' : `backend = ${sel.backend}`}>
			{#if sel.backend === 'oauth_device'}
				<FeatureGate feature="oauth_device" milestone="m2" compact>
					{#snippet children(source)}<DeviceLogin {source} />{/snippet}
				</FeatureGate>
			{:else}
				<form class="form" onsubmit={save}>
					{#if sel.backend === 'http_api' || sel.backend === 'local_lan'}
						<Field
							id="model"
							label="Model"
							hint={isFreeModel(sel.id, model)
								? 'Free model: its provider may keep your prompts or train on them. Prompts contain facts and logs of this machine.'
								: 'Leave empty to use the model built into ULA.'}
						>
							<input id="model" class="mono" list="model-list" aria-describedby="model-hint" bind:value={model} placeholder="built-in model" />
							<datalist id="model-list">
								{#each sel.models as m (m)}<option value={m}></option>{/each}
							</datalist>
						</Field>
						<Field id="base" label="Base URL" hint={sel.backend === 'local_lan' ? 'RFC1918 / Tailscale only when strict-local is on.' : undefined}>
							<input id="base" class="mono" type="url" bind:value={baseUrl} aria-describedby={sel.backend === 'local_lan' ? 'base-hint' : undefined} />
						</Field>
						<Field id="apikey" label="API key (write-only)" hint={keyPresent(sel) ? `A key is already stored as ${sel.vaultKey}; leave blank to keep it.` : `Stored in /etc/ula/secrets.vault as ${sel.vaultKey}. Never returned by the API.`}>
							<input id="apikey" type="password" autocomplete="off" aria-describedby="apikey-hint" bind:value={apiKey} placeholder={keyPresent(sel) ? '••••••••  (unchanged)' : ''} />
						</Field>
					{:else if sel.backend === 'cli_bridge'}
						<Field id="cli-preset" label="Subscription CLI">
							<select id="cli-preset" bind:value={cliPreset} onchange={applyCliPreset}>
								{#each CLI_PRESETS as c (c.id)}<option value={c.id}>{c.label}</option>{/each}
							</select>
						</Field>
						<Field id="cli-bin" label="Binary"><input id="cli-bin" class="mono" bind:value={cliBinary} /></Field>
						<Field id="cli-args" label="Arguments" hint="Brain-only mode: the CLI gets no tools; ulad injects the prompt and parses JSON.">
							<input id="cli-args" class="mono" aria-describedby="cli-args-hint" bind:value={cliArgs} />
						</Field>
					{:else}
						<p class="muted">The demo brain replays deterministic decisions. Good for demos and the test suites, no network needed.</p>
					{/if}

					<div class="toggle">
						<input id="strict-local" type="checkbox" role="switch" bind:checked={strictLocal} aria-describedby="strict-local-desc" />
						<span>
							<label for="strict-local"><strong>Strict local LLM</strong></label>
							<span class="muted" id="strict-local-desc">Refuse any non-LAN endpoint, even on failover.</span>
						</span>
					</div>

					<div class="row">
						<Button variant="primary" type="submit" icon="check" loading={saving}>Apply to ulad</Button>
					</div>
				</form>
			{/if}
		</Card>
	</div>

	<div class="stack">
		<Card title="Failover chain & quota" subtitle="Rolling-window caps checkpoint the task and auto-resume">
			<FeatureGate feature="quota_status" milestone="m2" compact>
				{#snippet children(source)}<QuotaChain {source} />{/snippet}
			</FeatureGate>
		</Card>
		{#if daemon.paused.length}
			<Card title="Paused tasks">
				<ul class="paused">
					{#each daemon.paused as t (t.id)}
						<li><a class="mono" href="/tasks?id={encodeURIComponent(t.id)}">{t.id}</a> <span class="muted">{t.summary ?? ''}</span></li>
					{/each}
				</ul>
			</Card>
		{/if}
	</div>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
		gap: var(--space-5);
		align-items: start;
	}
	.providers {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
		gap: var(--space-3);
	}
	.provider {
		position: relative;
		display: grid;
		gap: var(--space-1);
		align-content: start;
		text-align: left;
		padding: var(--space-4);
		padding-right: var(--space-6);
		border: 1px solid var(--border);
		background: var(--bg-surface);
		color: var(--fg);
		font: var(--text-caption);
		cursor: pointer;
	}
	.provider strong {
		font: var(--text-heading);
		font-size: 14px;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.provider:hover {
		border-color: var(--border-strong);
		background: var(--bg-raised);
	}
	.provider:focus-visible {
		outline-offset: -4px;
	}
	/* selected: Argent edge + filled diamond (shape, not only colour) */
	.provider::after {
		content: '';
		position: absolute;
		top: var(--space-4);
		right: var(--space-2);
		width: 9px;
		height: 9px;
		border: 2px solid var(--border-strong);
		transform: rotate(45deg);
	}
	.provider.selected {
		border-color: var(--accent);
		background: linear-gradient(135deg, var(--accent-soft), var(--bg-surface) 70%);
		box-shadow: inset 3px 0 0 var(--accent);
	}
	.provider.selected::after {
		border-color: var(--accent);
		background: var(--accent);
	}
	.between {
		justify-content: space-between;
	}
	.key {
		margin-top: var(--space-1);
		color: var(--fg-subtle);
	}
	.key.ok {
		color: var(--success);
	}
	.form {
		display: grid;
		gap: var(--space-4);
	}
	.toggle {
		display: flex;
		gap: var(--space-3);
		align-items: flex-start;
	}
	.toggle input {
		margin-top: 3px;
		width: 18px;
		height: 18px;
		accent-color: var(--accent);
		cursor: pointer;
	}
	.toggle label {
		cursor: pointer;
	}
	.toggle > span {
		display: grid;
		font: var(--text-caption);
	}
	.toggle strong {
		font: var(--text-label);
	}
	.paused {
		margin: 0;
		padding-left: var(--space-4);
		display: grid;
		gap: var(--space-2);
		font: var(--text-caption);
	}
	@media (max-width: 1100px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
	@media (forced-colors: active) {
		.provider.selected {
			border: 2px solid Highlight;
		}
		.provider.selected::after {
			forced-color-adjust: none;
			border-color: Highlight;
			background: Highlight;
		}
	}
</style>
