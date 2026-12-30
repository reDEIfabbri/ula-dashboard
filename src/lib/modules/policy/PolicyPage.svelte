<script lang="ts">
	import { api, type ApprovalPolicy } from '../../api/index.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import { toasts } from '../../stores/toasts.svelte.ts';
	import Button from '../../ui/Button.svelte';
	import Card from '../../ui/Card.svelte';
	import Field from '../../ui/Field.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';
	import { rovingKeydown } from '../../ui/a11y.ts';
	import { policyLabel, resolvePolicy, runsUnasked } from '../../domain/approval.ts';
	import FeatureGate from '../FeatureGate.svelte';
	import FetchPolicyView from './FetchPolicyView.svelte';

	// What each policy asks about comes from ulad. Do not repeat it in these texts.
	const POLICIES: { id: ApprovalPolicy; title: string; body: string; risk: string }[] = [
		{ id: 'tier_c_all', title: 'Ask the most', body: 'Used when no policy is set, or when the stored value is not known.', risk: 'Default · safest' },
		{ id: 'tier_c_pkg', title: 'Ask about packages', body: 'Other root changes run without asking, unless they always ask.', risk: 'Fewer pauses' },
		{ id: 'auto', title: 'Only what always asks', body: 'For tasks that run while you are away.', risk: 'Unattended' }
	];
	const rules = $derived(daemon.helpers?.approval);

	const prefs = $derived(daemon.snapshot?.prefs ?? {});
	const resolved = $derived(resolvePolicy(prefs.approval_policy));
	const policy = $derived(resolved.policy);
	let pending = $state<ApprovalPolicy | null>(null);
	/**
	 * Staged choice: arrow keys move the radio selection (APG pattern), so applying must be
	 * a separate, explicit action — a stray keypress must never change a root-level policy.
	 */
	let choice = $state<ApprovalPolicy | null>(null);
	const selected = $derived(choice ?? policy);
	// An unrecognized stored value can be replaced by explicitly choosing the policy ulad falls back to.
	const dirty = $derived(selected !== policy || (resolved.unrecognized !== undefined && choice !== null));

	async function applyPolicy() {
		const p = selected;
		if (!dirty) return;
		pending = p;
		const ok = await toasts.run('Update policy', () => api.prefs.setApprovalPolicy(p).then(() => true), `Approval policy → ${p}`);
		pending = null;
		await daemon.refresh();
		if (ok) choice = null;
	}

	let key = $state('');
	let val = $state('');
	async function savePref(e: SubmitEvent) {
		e.preventDefault();
		if (!key.trim()) return;
		await toasts.run('Save preference', () => api.prefs.set(key.trim(), val), `Saved ${key.trim()}`);
		key = '';
		val = '';
		await daemon.refresh();
	}
</script>

<PageHeader title="Policy" description="Decide how much the agent may do without you. Preferences are fed into the prompt's prefs_and_quirks block." />

<div class="stack">
	<Card title="Tier C approval gate" subtitle="Enforced by ulad, not by this page">
		{#if rules}
			<div class="always">
				<p>Asks under every policy, including <code>auto</code>:</p>
				<p class="calls">{#each rules.always as call (call)}<code>{call}</code>{/each}</p>
				<p>No policy asks for these:</p>
				<p class="calls">{#each rules.never as call (call)}<code>{call}</code>{/each}</p>
			</div>
		{:else}
			<p class="unknown" role="status">ulad has not reported what each policy asks about, so this page cannot list it.</p>
		{/if}
		{#if resolved.unrecognized !== undefined}
			<p class="unknown" role="status">
				Stored value <code>{resolved.unrecognized}</code> is not a known policy, so ulad enforces <code>{policyLabel(resolved)}</code>.
			</p>
		{/if}
		<!-- svelte-ignore a11y_interactive_supports_focus -->
		<div class="policies" role="radiogroup" aria-label="Approval policy" onkeydown={(e) => rovingKeydown(e, '[role="radio"]')}>
			{#each POLICIES as p (p.id)}
				{@const checked = selected === p.id}
				<button
					type="button"
					role="radio"
					aria-checked={checked}
					tabindex={checked ? 0 : -1}
					aria-labelledby="pol-{p.id}-title"
					aria-describedby="pol-{p.id}-risk pol-{p.id}-body pol-{p.id}-asks pol-{p.id}-runs pol-{p.id}-cur"
					class="policy"
					class:selected={checked}
					aria-disabled={pending !== null || undefined}
					onclick={() => {
						if (pending === null) choice = p.id;
					}}
				>
					<span class="risk" id="pol-{p.id}-risk">{p.risk}</span>
					<strong id="pol-{p.id}-title">{p.title}</strong>
					<span class="muted" id="pol-{p.id}-body">{p.body}</span>
					{#if rules}
						{@const unasked = runsUnasked(rules, p.id)}
						<span class="pauses" id="pol-{p.id}-asks">
							<span class="pauses-label">Also asks for</span>
							{#each rules.policies[p.id] ?? [] as call (call)}<code>{call}</code>{:else}<span class="muted">nothing extra</span>{/each}
						</span>
						{#if unasked.length}
							<span class="pauses" id="pol-{p.id}-runs">
								<span class="pauses-label">Runs without asking</span>
								{#each unasked as call (call)}<code>{call}</code>{/each}
							</span>
						{/if}
					{/if}
					<span class="foot">
						<code>{p.id}</code>
						<span id="pol-{p.id}-cur">{#if policy === p.id}<span class="current">In effect</span>{/if}</span>
					</span>
				</button>
			{/each}
		</div>
		<div class="apply row">
			<Button variant="primary" icon="shield" loading={pending !== null} disabled={!dirty} onclick={applyPolicy}>Apply policy</Button>
			{#if dirty}
				<Button variant="ghost" onclick={() => (choice = null)}>Discard</Button>
				<p class="pending-note" role="status">Not applied yet: ulad still enforces <code>{policy}</code>.</p>
			{:else}
				<p class="pending-note muted">Select a policy, then apply it.</p>
			{/if}
		</div>
	</Card>

	<Card title="Downloads" subtitle="What the AI may fetch from the internet (set in /etc/ula/config.toml)">
		<FeatureGate feature="fetch_policy" milestone="m2" compact>
			{#snippet children(source)}<FetchPolicyView {source} />{/snippet}
		</FeatureGate>
	</Card>

	<Card title="Operator preferences" subtitle="Free-form key/value hints (e.g. preferred editor, locale, network manager)">
		<table>
			<caption class="visually-hidden">Operator preferences</caption>
			<thead><tr><th scope="col">Key</th><th scope="col">Value</th></tr></thead>
			<tbody>
				{#each Object.entries(prefs) as [k, v] (k)}
					<tr>
						<td class="mono">{k}</td>
						<td class="mono">{v}</td>
					</tr>
				{/each}
			</tbody>
		</table>
		<form class="add" onsubmit={savePref}>
			<Field id="pref-key" label="Key"><input id="pref-key" class="mono" bind:value={key} placeholder="network_manager" /></Field>
			<Field id="pref-val" label="Value"><input id="pref-val" class="mono" bind:value={val} placeholder="NetworkManager" /></Field>
			<Button type="submit" icon="plus" disabled={!key.trim()}>Save preference</Button>
		</form>
	</Card>
</div>

<style>
	.policies {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
		gap: var(--space-3);
	}
	.policy {
		position: relative;
		display: grid;
		gap: var(--space-2);
		align-content: start;
		text-align: left;
		padding: var(--space-4);
		padding-right: var(--space-8);
		border: 1px solid var(--border);
		background: var(--bg-raised);
		color: var(--fg);
		font: var(--text-caption);
		cursor: pointer;
	}
	.policy:hover:not([aria-disabled='true']) {
		border-color: var(--border-strong);
	}
	.policy[aria-disabled='true'] {
		cursor: progress;
	}
	.policy:focus-visible {
		outline-offset: -4px;
	}
	/* radio indicator: hollow / filled diamond (shape, not only colour) */
	.policy::after {
		content: '';
		position: absolute;
		top: var(--space-4);
		right: var(--space-4);
		width: 10px;
		height: 10px;
		border: 2px solid var(--border-strong);
		transform: rotate(45deg);
	}
	.policy.selected {
		border-color: var(--accent);
		box-shadow: inset 3px 0 0 var(--accent);
		background: linear-gradient(135deg, var(--accent-soft), var(--bg-raised) 70%);
	}
	.policy.selected::after {
		border-color: var(--accent);
		background: var(--accent);
	}
	.policy strong {
		font: var(--text-heading);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
	}
	.current {
		font: var(--text-badge);
		font-size: 10.5px;
		text-transform: uppercase;
		padding: 1px 6px;
		border: 1px solid color-mix(in srgb, var(--success) 50%, transparent);
		background: var(--success-soft);
		color: var(--success);
	}
	.apply {
		margin-top: var(--space-4);
	}
	.always {
		font: var(--text-caption);
		color: var(--fg-muted);
		margin: 0 0 var(--space-3);
	}
	.calls {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
		margin: var(--space-1) 0 var(--space-2);
	}
	.calls code,
	.pauses code {
		padding: 0 var(--space-1);
		border: 1px solid var(--border-strong);
		color: var(--fg);
	}
	.unknown {
		font: var(--text-caption);
		color: var(--warning);
		margin: 0 0 var(--space-3);
	}
	.pauses {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: var(--space-1);
	}
	.pauses-label {
		flex-basis: 100%;
		font: var(--text-label);
		font-size: 10.5px;
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
		color: var(--fg-subtle);
	}
	.pending-note {
		font: var(--text-caption);
		color: var(--warning);
	}
	.pending-note.muted {
		color: var(--fg-subtle);
	}
	.risk {
		font: var(--text-caption);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--accent-text);
	}
	.foot code {
		color: var(--fg-subtle);
	}
	table {
		width: 100%;
		border-collapse: collapse;
	}
	th {
		text-align: left;
		font: var(--text-label);
		font-size: 11.5px;
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
		color: var(--fg-subtle);
		padding: var(--space-2);
		border-bottom: 1px solid var(--border);
	}
	td {
		padding: var(--space-2);
		border-bottom: 1px solid var(--border);
		font-size: 12.5px;
	}
	.add {
		display: grid;
		grid-template-columns: 1fr 1fr auto;
		gap: var(--space-3);
		align-items: end;
		margin-top: var(--space-4);
	}
	@media (max-width: 640px) {
		.add {
			grid-template-columns: 1fr;
		}
	}
	@media (forced-colors: active) {
		.policy.selected {
			border: 2px solid Highlight;
		}
		.policy.selected::after {
			forced-color-adjust: none;
			border-color: Highlight;
			background: Highlight;
		}
	}
</style>
