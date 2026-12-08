<script lang="ts">
	import { ApiError, UnauthorizedError } from '../api/index.ts';
	import { daemon } from '../stores/daemon.svelte.ts';
	import BrandMark from '../ui/BrandMark.svelte';
	import Button from '../ui/Button.svelte';
	import Field from '../ui/Field.svelte';

	let token = $state('');
	let error = $state('');
	let busy = $state(false);
	let input: HTMLInputElement | undefined = $state();

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		error = '';
		try {
			await daemon.login(token.trim());
			token = '';
		} catch (err) {
			error = err instanceof UnauthorizedError || (err instanceof ApiError && err.status === 401)
				? 'That token was rejected. Run `ula token` again and paste the full value.'
				: err instanceof Error ? err.message : String(err);
			input?.focus();
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>Unlock · ULA Operator</title></svelte:head>

<main class="gate">
	<form class="panel frame" onsubmit={submit} aria-labelledby="gate-title" aria-describedby="gate-desc">
		<div class="hazard" aria-hidden="true"></div>
		<div class="head">
			<BrandMark size={44} />
			<div>
				<p class="eyebrow">Restricted terminal · Level 3</p>
				<h1 id="gate-title">Operator clearance required</h1>
			</div>
		</div>
		<p class="desc" id="gate-desc">
			Mutating actions on this host require the operator token. It's scoped to the
			<code>ula-operator</code> group and never stored in <code>config.toml</code>.
		</p>
		<Field id="token" label="Operator token" required error={error || undefined} hint="Get it with: ula token   (Docker: docker exec ula-poc-sandbox ula token)">
			<input
				bind:this={input}
				id="token"
				type="password"
				autocomplete="off"
				spellcheck="false"
				bind:value={token}
				required
				aria-required="true"
				aria-invalid={error ? 'true' : undefined}
				aria-describedby="token-hint"
			/>
		</Field>
		<!-- Errors are announced through this live region and linked to the field above. -->
		<p class="visually-hidden" role="alert">{error}</p>
		<Button variant="primary" type="submit" loading={busy} icon="key">Authenticate</Button>
		<p class="motto" aria-hidden="true">ULA Operations Directorate — tamper-evident, loopback-only</p>
	</form>
</main>

<style>
	.gate {
		min-height: 100vh;
		display: grid;
		place-items: center;
		padding: var(--space-6);
		background:
			radial-gradient(ellipse at 50% 0%, var(--accent-soft), transparent 60%),
			transparent;
	}
	.panel {
		--cut: var(--cut-lg);
		--frame-border: color-mix(in srgb, var(--accent) 55%, var(--border));
		width: min(460px, 100%);
		display: grid;
		gap: var(--space-4);
		padding: var(--space-8);
		padding-top: var(--space-6);
		filter: drop-shadow(0 18px 40px rgb(0 0 0 / 0.35));
	}
	.hazard {
		height: 8px;
		margin: 0 calc(-1 * var(--space-4));
		background: var(--hazard);
		clip-path: polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%);
	}
	.head {
		display: flex;
		align-items: center;
		gap: var(--space-4);
	}
	.eyebrow {
		color: var(--accent-text);
	}
	h1 {
		font: var(--text-title);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.desc {
		font: var(--text-caption);
		color: var(--fg-muted);
	}
	.motto {
		font: var(--text-caption);
		font-size: 11px;
		text-align: center;
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
		color: var(--fg-subtle);
	}
</style>
