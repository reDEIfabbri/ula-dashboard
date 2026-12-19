<script lang="ts">
	import { MILESTONES, type MilestoneId } from '../../domain/roadmap.ts';
	import Badge from '../../ui/Badge.svelte';
	import Card from '../../ui/Card.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';
	import FeatureGate from '../FeatureGate.svelte';
	import PlatformBackends from './PlatformBackends.svelte';

	const MATRIX: { os: string; privilege: string; display: string; pkg: string; firewall: string; sandbox: string; milestone: MilestoneId }[] = [
		{ os: 'Linux (Arch / Debian / Kali)', privilege: 'ula-tierc-broker + deny-by-default polkit', display: 'Xvfb :99 + i3', pkg: 'apt / pacman (+ inspected local installs)', firewall: 'nftables', sandbox: 'Landlock + seccomp (fail closed)', milestone: 'poc' },
		{ os: 'FreeBSD', privilege: 'ula-tierc-broker (rc.d); doas only for pinned-args Tier B', display: 'Xvfb :99 + i3', pkg: 'pkg', firewall: 'pf', sandbox: 'Capsicum', milestone: 'm4' },
		{ os: 'OpenBSD', privilege: 'ula-tierc-broker (rc.d); doas only for pinned-args Tier B', display: 'Xvfb :99 + i3', pkg: 'pkg_add (unsigned only via allowlist)', firewall: 'pf', sandbox: 'pledge + unveil', milestone: 'm4' },
		{ os: 'macOS', privilege: 'ula-tierc-broker (launchd)', display: 'XQuartz :99 (Aqua optional)', pkg: '.pkg via ula-pkg-local (Homebrew TBD)', firewall: 'pf', sandbox: 'Seatbelt', milestone: 'phase3' },
		{ os: 'Windows', privilege: 'ulad-svc (SCM)', display: 'Separate session; console mode with input lock', pkg: 'winget download → ula-pkg-local', firewall: 'WFP', sandbox: 'No privileges on the ula token', milestone: 'phase3' }
	];
</script>

<PageHeader title="Platform" description="The Platform Abstraction Layer keeps ulad, the CLI and this dashboard identical across OSes; only these backends change." />

<div class="stack">
	<FeatureGate feature="platform" milestone="m4" compact>
		{#snippet children(source)}
			<PlatformBackends {source} />
		{/snippet}
	</FeatureGate>

	<Card title="Support matrix" padded={false}>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="scroll" tabindex="0" role="group" aria-label="Support matrix (scrolls horizontally)">
			<table>
				<caption class="visually-hidden">Platform support matrix</caption>
				<thead>
					<tr><th scope="col">Platform</th><th scope="col">Privilege</th><th scope="col">Display</th><th scope="col">Packages</th><th scope="col">Firewall</th><th scope="col">Sandbox</th><th scope="col">Status</th></tr>
				</thead>
				<tbody>
					{#each MATRIX as r (r.os)}
						<tr>
							<th scope="row"><strong>{r.os}</strong></th>
							<td>{r.privilege}</td>
							<td>{r.display}</td>
							<td class="mono">{r.pkg}</td>
							<td class="mono">{r.firewall}</td>
							<td>{r.sandbox}</td>
							<td>
								{#if MILESTONES[r.milestone].done}
									<Badge tone="success" dot>supported</Badge>
								{:else}
									<Badge title={MILESTONES[r.milestone].title}>planned · {MILESTONES[r.milestone].label}</Badge>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</Card>
</div>

<style>
	.scroll {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font: var(--text-caption);
	}
	.scroll:focus-visible {
		outline-offset: -2px;
	}
	thead th {
		text-transform: uppercase;
		letter-spacing: var(--tracking-caps);
		font-size: 11px;
	}
	tbody th {
		font: var(--text-caption);
		color: var(--fg);
	}
	th {
		text-align: left;
		color: var(--fg-subtle);
		font: var(--text-label);
		padding: var(--space-3) var(--space-4);
		border-bottom: 1px solid var(--border);
		white-space: nowrap;
	}
	td,
	tbody th {
		padding: var(--space-3) var(--space-4);
		border-bottom: 1px solid var(--border);
		white-space: nowrap;
	}
	tr:last-child td,
	tr:last-child th {
		border-bottom: 0;
	}
</style>
