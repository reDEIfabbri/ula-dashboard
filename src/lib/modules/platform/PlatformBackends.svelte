<script lang="ts">
	import type { PlatformInfo, UlaApi } from '../../api/index.ts';

	let { source }: { source: UlaApi } = $props();
	let info = $state<PlatformInfo | null>(null);
	$effect(() => {
		source.platform.get().then((p) => (info = p), () => {});
	});
</script>

{#if info}
	<dl class="backends">
		{#each [
			['OS', `${info.distro ?? info.os} · ${info.arch}`],
			['Kernel', info.kernel ?? '—'],
			['Init', info.init_system],
			['Privilege', info.privilege_backend],
			['Display', info.display_backend],
			['Packages', info.package_backend],
			['Firewall', info.firewall_backend],
			['Sandbox', info.sandbox.join(' + ')]
		] as [k, v] (k)}
			<div class="b">
				<dt class="muted">{k}</dt>
				<dd class="mono">{v}</dd>
			</div>
		{/each}
	</dl>
{/if}

<style>
	.backends {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: var(--space-3);
	}
	.backends {
		margin: 0;
	}
	.b {
		display: grid;
		gap: 2px;
		padding: var(--space-4);
		border: 1px solid var(--border);
		border-left: 3px solid var(--accent);
		background: var(--bg-surface);
		font: var(--text-caption);
	}
	dt {
		font: var(--text-label);
		font-size: 11px;
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
	}
	dd {
		margin: 0;
		font-size: 13px;
		font-weight: 600;
		word-break: break-word;
	}
</style>
