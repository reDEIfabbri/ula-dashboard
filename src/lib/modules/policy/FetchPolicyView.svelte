<script lang="ts">
	import type { FetchPolicy, UlaApi } from '../../api/index.ts';
	import { ALWAYS_RULES, FETCH_CONFIG, FETCH_RESTART, formatBytes, hostRule, modeInfo, normalizePolicy, unlistedHosts } from '../../domain/downloads.ts';
	import Badge from '../../ui/Badge.svelte';
	import CodeBlock from '../../ui/CodeBlock.svelte';

	let { source }: { source: UlaApi } = $props();
	let raw = $state<FetchPolicy | null>(null);
	let error = $state<string | null>(null);

	$effect(() => {
		source.fetch.policy().then(
			(p) => {
				raw = p;
				error = null;
			},
			(err) => (error = err instanceof Error ? err.message : String(err))
		);
	});

	const p = $derived(raw ? normalizePolicy(raw) : null);
	const mode = $derived(p ? modeInfo(p.mode) : null);
	const unlisted = $derived(p ? unlistedHosts(p) : undefined);
</script>

{#if error}
	<p class="error" role="alert">Could not load the download policy: {error}</p>
{:else if !p || !mode}
	<p class="muted" aria-busy="true">Loading download policy…</p>
{:else}
	<div class="mode">
		<Badge tone={mode.tone}><span class="visually-hidden">Mode{' '}</span>{p.mode}</Badge>
		<strong>{mode.title}</strong>
		<span class="muted">{mode.allows}</span>
	</div>

	{#if p.mode !== 'off'}
		<dl class="facts">
			<dt>Allowed hosts</dt>
			<dd>
				{#if p.allowed_hosts.length}
					<ul class="hosts">
						{#each p.allowed_hosts as h (h)}<li><code>{h}</code> <span class="muted">{hostRule(h)}</span></li>{/each}
					</ul>
				{:else}
					<span class="muted">None{p.mode === 'allowlist' ? ': nothing can be downloaded' : ''}</span>
				{/if}
			</dd>
			{#if unlisted}
				<dt>All other hosts</dt>
				<dd>{unlisted.text} <span class="muted">({unlisted.detail})</span></dd>
			{/if}
			{#if p.mode === 'sources'}
				<dt>From package sources</dt>
				<dd>
					{#if p.source_hosts.length}
						<ul class="hosts">{#each p.source_hosts as h (h)}<li><code>{h}</code></li>{/each}</ul>
					{:else}
						<span class="muted">No mirror hosts found in the apt/pacman sources</span>
					{/if}
				</dd>
			{/if}
			<dt>Ports</dt>
			<dd class="mono">{p.allowed_ports.length ? p.allowed_ports.join(', ') : '—'}</dd>
			<dt>Plain HTTP</dt>
			<dd>
				{#if p.allow_plain_http}
					Allowed <span class="muted">(the default: apt and pacman check package signatures, and many mirrors use plain HTTP)</span>
				{:else}
					Refused <span class="muted">(HTTPS only)</span>
				{/if}
			</dd>
			<dt>Largest download</dt>
			<dd class="mono">{formatBytes(p.max_bytes)}</dd>
			<dt>Package installs</dt>
			<dd>{p.package_proxy ? 'apt and pacman go through ulad’s proxy, under these rules' : 'Not proxied by ulad'}</dd>
		</dl>
	{/if}

	<ul class="always" aria-label="Rules in every mode">
		{#each ALWAYS_RULES as r (r)}<li>{r}</li>{/each}
	</ul>

	<p class="muted change">
		Read-only here. Change the <code>[fetch]</code> section of <code>{FETCH_CONFIG}</code>, then restart the daemon:
	</p>
	<CodeBlock code={FETCH_RESTART} />
{/if}

<style>
	.mode {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: var(--space-1) var(--space-3);
		margin-bottom: var(--space-3);
	}
	.facts {
		display: grid;
		grid-template-columns: max-content minmax(0, 1fr);
		gap: var(--space-2) var(--space-4);
		margin: 0 0 var(--space-3);
		font: var(--text-caption);
	}
	.facts dt {
		font: var(--text-label);
		font-size: 11.5px;
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
		color: var(--fg-muted);
		padding-top: 2px;
	}
	.facts dd {
		margin: 0;
	}
	.hosts {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
	}
	.always {
		margin: 0 0 var(--space-3);
		padding-left: var(--space-4);
		font: var(--text-caption);
		color: var(--fg-muted);
	}
	.change {
		font: var(--text-caption);
		margin: 0 0 var(--space-2);
	}
	.error {
		color: var(--danger);
		font: var(--text-caption);
	}
</style>
