<script lang="ts">
	import { api } from '../../api/index.ts';
	import Icon from '../../ui/Icon.svelte';

	/**
	 * On-demand MJPEG view of :99. ulad spawns ffmpeg only while a viewer is
	 * connected and returns 503 when Xvfb yields no frames — then we show the
	 * no-signal state instead of a broken image.
	 */
	let { height = 'auto', label = ':99 virtual desktop' }: { height?: string; label?: string } = $props();

	let mode = $state<'loading' | 'live' | 'nosignal'>('loading');
	let attempt = $state(0);
	const src = $derived(`${api.display.mjpegUrl()}?v=${attempt}`);

	function retry() {
		mode = 'loading';
		attempt += 1;
	}
</script>

<div class="viewport" style:height>
	{#if mode !== 'nosignal'}
		<img {src} alt={label} onload={() => (mode = 'live')} onerror={() => (mode = 'nosignal')} class:hidden={mode !== 'live'} />
	{/if}
	<!-- Stream state changes are announced; the overlay text is the same message. -->
	<div class="visually-hidden" role="status">
		{mode === 'loading' ? `Connecting to ${label} stream` : mode === 'live' ? `${label} stream is live` : `No signal from ${label}`}
	</div>
	{#if mode === 'loading'}
		<div class="overlay" aria-hidden="true"><span class="spinner"></span>Connecting to stream…</div>
	{:else if mode === 'nosignal'}
		<div class="overlay nosignal">
			<Icon name="monitor" size={28} />
			<strong>No signal from {label}</strong>
			<span>Xvfb isn't capturing (HTTP 503) or no X server on this host. Use <code>--docker</code> or install <code>xorg-server-xvfb</code>.</span>
			<button type="button" onclick={retry}><Icon name="refresh" size={14} /> Retry stream</button>
		</div>
	{/if}
	{#if mode === 'live'}
		<span class="live" aria-hidden="true"><span class="dot"></span>LIVE · 25 fps</span>
	{/if}
	<span class="bracket tl" aria-hidden="true"></span>
	<span class="bracket br" aria-hidden="true"></span>
</div>

<style>
	/* Always a dark "monitor", in both themes: it frames a video feed. */
	.viewport {
		position: relative;
		aspect-ratio: 16 / 9;
		width: 100%;
		overflow: hidden;
		background:
			repeating-linear-gradient(0deg, transparent 0 3px, rgb(255 255 255 / 0.02) 3px 4px),
			radial-gradient(ellipse at center, #1a1410, #060504);
		border: 1px solid #3a342e;
		color: #d2c8bd;
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: contain;
		display: block;
	}
	.hidden {
		visibility: hidden;
		position: absolute;
	}
	.overlay {
		position: absolute;
		inset: 0;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: var(--space-2);
		padding: var(--space-6);
		text-align: center;
		font: var(--text-caption);
	}
	.overlay :global(svg) {
		color: #ff8f4d;
	}
	.nosignal strong {
		color: #f3eee8;
		font: var(--text-heading);
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	.nosignal span {
		max-width: 46ch;
	}
	.nosignal code {
		color: #f3eee8;
	}
	button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-top: var(--space-2);
		min-height: 32px;
		padding: 0 var(--space-3);
		border: 1px solid #7a6e62;
		background: #1f1c19;
		color: #f3eee8;
		font: var(--text-label);
		font-size: 12px;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		cursor: pointer;
	}
	button:hover {
		border-color: #ff8f4d;
	}
	button:focus-visible {
		outline-color: #ffd23f;
	}
	.live {
		position: absolute;
		top: var(--space-3);
		left: var(--space-4);
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 3px 8px;
		background: rgb(0 0 0 / 0.7);
		border: 1px solid rgb(255 112 112 / 0.5);
		color: #fff;
		font: var(--text-badge);
		font-size: 10.5px;
		letter-spacing: 0.08em;
	}
	.dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: #ff7070;
		animation: blink 1.2s infinite;
	}
	.bracket {
		position: absolute;
		width: 18px;
		height: 18px;
		border-color: #ff6b1a;
		border-style: solid;
		pointer-events: none;
	}
	.tl {
		top: 6px;
		left: 6px;
		border-width: 2px 0 0 2px;
	}
	.br {
		right: 6px;
		bottom: 6px;
		border-width: 0 2px 2px 0;
	}
	.spinner {
		width: 20px;
		height: 20px;
		border-radius: 50%;
		border: 2px solid currentColor;
		border-right-color: transparent;
		animation: spin 0.8s linear infinite;
	}
	@keyframes spin { to { transform: rotate(360deg); } }
	@keyframes blink { 50% { opacity: 0.3; } }
</style>
