<script lang="ts">
	/**
	 * ULA mark: an original, UAC-inspired industrial emblem (chamfered plate, angular "U",
	 * Argent core). Decorative — the adjacent text always carries the name.
	 */
	let { size = 32 }: { size?: number } = $props();
</script>

<svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false">
	<path d="M7 1h18l6 6v18l-6 6H7l-6-6V7z" fill="var(--bg-raised)" stroke="var(--accent)" stroke-width="1.5" />
	<path d="M8 8h4.5v11h7V8H24v13.5L20.5 25h-9L8 21.5z" fill="var(--fg)" />
	<path d="M14 15h4v4h-4z" fill="var(--accent)" />
	<path d="M11 3.5h10" stroke="var(--accent)" stroke-width="1.5" />
</svg>
