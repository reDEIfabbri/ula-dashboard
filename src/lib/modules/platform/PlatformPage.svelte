<script lang="ts">
	import { MILESTONES, type MilestoneId } from '../../domain/roadmap.ts';
	import Badge from '../../ui/Badge.svelte';
	import Card from '../../ui/Card.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';
	import FeatureGate from '../FeatureGate.svelte';
	import PlatformBackends from './PlatformBackends.svelte';

	const MATRIX: { os: string; privilege: string; display: string; pkg: string; firewall: string; sandbox: string; milestone: MilestoneId }[] = [
		{ os: 'Linux (Arch / Debian / Kali)', privilege: 'sudoers + polkit', display: 'Xvfb :99 + i3', pkg: 'pacman / apt', firewall: 'nftables', sandbox: 'Landlock + seccomp', milestone: 'poc' },
		{ os: 'FreeBSD', privilege: 'doas', display: 'Xvfb :99 + i3', pkg: 'pkg', firewall: 'pf', sandbox: 'Capsicum', milestone: 'm4' },
		{ os: 'OpenBSD', privilege: 'doas', display: 'Xvfb :99 + i3', pkg: 'pkg_add', firewall: 'pf', sandbox: 'pledge + unveil', milestone: 'm4' },
		{ os: 'macOS', privilege: 'ulad-svc (launchd)', display: 'XQuartz :99 / Aqua', pkg: 'brew', firewall: 'pf', sandbox: 'sandbox-exec', milestone: 'phase3' },
		{ os: 'Windows', privilege: 'ulad-svc (SCM)', display: 'Child RDP session', pkg: 'winget', firewall: 'WFP', sandbox: 'AppContainer', milestone: 'phase3' }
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
