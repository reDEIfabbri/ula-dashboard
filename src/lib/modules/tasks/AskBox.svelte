<script lang="ts">
	import { goto } from '$app/navigation';
	import { api } from '../../api/index.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import { toasts } from '../../stores/toasts.svelte.ts';
	import Button from '../../ui/Button.svelte';
	import Icon from '../../ui/Icon.svelte';

	let { compact = false }: { compact?: boolean } = $props();

	const PRESETS = [
		{ label: 'Workstation rescue', goal: 'Full Workstation Rescue: probe hardware, PCI, net, GUI widgets, and execute curved-mouse fixes on :99' },
		{ label: 'Network & socket audit', goal: 'Network & Socket Audit: inspect interfaces, listening sockets, and lock firewall' },
		{ label: 'Blind-secret Wi-Fi patch', goal: 'patch wifi config using secret' },
		{ label: 'Tier C package approval', goal: 'install package pipewire' },
		{ label: 'ArchWiki lookup', goal: 'lookup Arch wiki doc PipeWire' }
	];

	const goalId = $props.id();
	let goal = $state('');
	let textarea: HTMLTextAreaElement | undefined = $state();
	let busy = $state(false);
	const secrets = $derived(daemon.snapshot?.secret_names ?? []);

	async function submit(text = goal) {
		if (!text.trim()) return;
		busy = true;
		const t = await toasts.run('Submit task', () => api.tasks.submit(text.trim()));
		busy = false;
		if (t) {
			goal = '';
			toasts.push('info', `Task ${t.id} queued`);
			await daemon.refresh();
			await goto(`/tasks?id=${encodeURIComponent(t.id)}`);
		}
	}

	function insertHandle(name: string) {
		goal = `${goal}${goal && !goal.endsWith(' ') ? ' ' : ''}{{ULA_SECRET:${name}}} `;
		// back to the text, caret at the end, so typing continues naturally
		textarea?.focus();
		queueMicrotask(() => textarea?.setSelectionRange(goal.length, goal.length));
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void submit();
	}
</script>

<form class="ask frame" class:compact aria-label="New task" onsubmit={(e) => { e.preventDefault(); void submit(); }}>
	<label for={goalId} class="prompt-label"><span class="caret" aria-hidden="true">&gt;</span> Describe the goal</label>
	<textarea
		bind:this={textarea}
		id={goalId}
		bind:value={goal}
		{onkeydown}
		aria-describedby="{goalId}-kbd"
		aria-keyshortcuts="Control+Enter Meta+Enter"
		rows={compact ? 2 : 3}
		placeholder="Describe what's broken or what to set up — e.g. “Wi-Fi on my AX200 doesn't work; connect to MyWorkshopNet with wifi_psk and persist across reboot.”"
	></textarea>
	<div class="bar">
		<div class="row handles">
			{#if secrets.length}
				<span class="muted small" id="{goalId}-handles">Insert vault handle:</span>
				<div class="row" role="group" aria-labelledby="{goalId}-handles">
					{#each secrets.slice(0, 5) as s (s)}
						<button type="button" class="handle" onclick={() => insertHandle(s)}>
							<Icon name="lock" size={12} />{s}
						</button>
					{/each}
				</div>
			{/if}
		</div>
		<div class="row">
			<span class="muted small" id="{goalId}-kbd"><kbd>Ctrl</kbd> + <kbd>Enter</kbd><span class="visually-hidden">{' '}runs the task</span></span>
			<Button variant="primary" type="submit" icon="send" loading={busy} disabled={!goal.trim()}>Run task</Button>
		</div>
	</div>
	{#if !compact}
		<div class="row presets">
			<span class="muted small" id="{goalId}-presets">Quick start (runs immediately):</span>
			<div class="row" role="group" aria-labelledby="{goalId}-presets">
				{#each PRESETS as p (p.label)}
					<button type="button" class="preset" onclick={() => submit(p.goal)} disabled={busy}>
						<Icon name="play" size={11} />{p.label}
					</button>
				{/each}
			</div>
		</div>
	{/if}
</form>

<style>
	.ask {
		--cut: var(--cut-lg);
		--frame-bg: linear-gradient(180deg, var(--bg-surface), var(--bg-raised));
		--frame-border: var(--border-strong);
		display: grid;
		gap: var(--space-3);
		padding: var(--space-4) var(--space-5);
	}
	.ask:focus-within {
		--frame-border: var(--accent);
	}
	.prompt-label {
		font: var(--text-label);
		font-size: 11.5px;
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
		color: var(--fg-muted);
	}
	.caret {
		color: var(--accent-text);
	}
	textarea {
		width: 100%;
		resize: vertical;
		border: 1px solid var(--border);
		background: var(--bg-sunken);
		color: var(--fg);
		font: var(--text-body);
		font-size: 15px;
		padding: var(--space-2) var(--space-3);
	}
	textarea::placeholder {
		color: var(--fg-subtle);
		opacity: 1;
	}
	textarea:focus-visible {
		border-color: var(--accent);
	}
	.bar {
		display: flex;
		justify-content: space-between;
		gap: var(--space-3);
		flex-wrap: wrap;
	}
	.small {
		font: var(--text-caption);
	}
	kbd {
		font: var(--text-badge);
		font-size: 11px;
		padding: 1px 5px;
		border: 1px solid var(--border-strong);
		border-bottom-width: 2px;
		background: var(--bg-raised);
		color: var(--fg-muted);
	}
	.handle,
	.preset {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		min-height: 28px;
		padding: 0 10px;
		border: 1px solid var(--border-strong);
		background: var(--bg-surface);
		color: var(--fg-muted);
		font: var(--text-caption);
		cursor: pointer;
	}
	.preset {
		font: var(--text-label);
		font-size: 11.5px;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.preset :global(svg) {
		color: var(--accent-text);
	}
	.handle {
		font-family: var(--font-mono);
		color: var(--accent-2);
		border-color: color-mix(in srgb, var(--accent-2) 45%, transparent);
	}
	.handle:hover,
	.preset:hover:not(:disabled) {
		color: var(--fg);
		border-color: var(--fg-subtle);
		background: var(--bg-hover);
	}
	.preset:disabled {
		cursor: not-allowed;
		color: var(--fg-subtle);
	}
	.presets {
		padding-top: var(--space-3);
		border-top: 1px dashed var(--border);
	}
</style>
