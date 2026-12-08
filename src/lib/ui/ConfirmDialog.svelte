<script lang="ts">
	import type { Snippet } from 'svelte';
	import Button from './Button.svelte';

	let { open = $bindable(false), title, confirmLabel = 'Confirm', tone = 'primary', onconfirm, children }: {
		open?: boolean;
		title: string;
		confirmLabel?: string;
		tone?: 'primary' | 'danger';
		onconfirm: () => void | Promise<void>;
		children?: Snippet;
	} = $props();

	const uid = $props.id();
	let dialog: HTMLDialogElement | undefined = $state();
	let busy = $state(false);

	// showModal() makes the rest of the page inert, traps focus, focuses the first control
	// (Cancel: the safe choice) and closes on Escape; the browser restores focus on close.
	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});

	async function confirm() {
		busy = true;
		try {
			await onconfirm();
			open = false;
		} finally {
			busy = false;
		}
	}
</script>

<dialog
	bind:this={dialog}
	class="frame {tone}"
	onclose={() => (open = false)}
	aria-labelledby="{uid}-title"
	aria-describedby={children ? `${uid}-body` : undefined}
>
	<div class="stripe" aria-hidden="true"></div>
	<h2 id="{uid}-title">{title}</h2>
	{#if children}<div class="body" id="{uid}-body">{@render children()}</div>{/if}
	<div class="row actions">
		<Button variant="ghost" onclick={() => (open = false)}>Cancel</Button>
		<Button variant={tone === 'danger' ? 'danger' : 'primary'} loading={busy} onclick={confirm}>{confirmLabel}</Button>
	</div>
</dialog>

<style>
	dialog {
		--cut: var(--cut-lg);
		--frame-bg: var(--bg-surface);
		--frame-border: var(--border-strong);
		width: min(500px, calc(100vw - 32px));
		padding: var(--space-6);
		padding-top: var(--space-5);
		color: var(--fg);
	}
	dialog.danger {
		--frame-border: color-mix(in srgb, var(--danger) 70%, var(--border));
	}
	dialog::backdrop {
		background: var(--scrim);
		backdrop-filter: blur(3px) grayscale(0.4);
	}
	.stripe {
		height: 6px;
		margin-bottom: var(--space-4);
		background: var(--hazard);
		clip-path: polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%);
	}
	.primary .stripe {
		background: var(--accent);
	}
	h2 {
		font: var(--text-title);
		text-transform: uppercase;
		letter-spacing: 0.03em;
	}
	.body {
		margin-top: var(--space-3);
		color: var(--fg-muted);
	}
	.actions {
		justify-content: flex-end;
		margin-top: var(--space-6);
	}
</style>
