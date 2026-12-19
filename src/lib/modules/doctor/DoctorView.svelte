<script lang="ts">
	import type { CheckStatus, DoctorReport, UlaApi } from '../../api/index.ts';
	import Button from '../../ui/Button.svelte';
	import Card from '../../ui/Card.svelte';
	import CodeBlock from '../../ui/CodeBlock.svelte';
	import Icon from '../../ui/Icon.svelte';
	import Kpi from '../../ui/Kpi.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';
	import { relativeTime } from '../../util/format.ts';

	let { source }: { source: UlaApi } = $props();
	let report = $state<DoctorReport | null>(null);
	let running = $state(false);

	async function run() {
		running = true;
		try {
			report = await source.doctor.run();
		} finally {
			running = false;
		}
	}

	$effect(() => {
		void source;
		void run();
	});

	const LABEL: Record<CheckStatus, string> = { pass: 'Pass', warn: 'Warning', fail: 'Fail', skip: 'Skipped' };
	const ICON: Record<CheckStatus, 'check' | 'alert' | 'x' | 'info'> = { pass: 'check', warn: 'alert', fail: 'x', skip: 'info' };
</script>

<PageHeader title="Doctor" description="Pre-flight health & security checks: users, sockets, :99, Tier C broker, doas (BSD), polkit, udev, firewall, capabilities.">
	{#snippet actions()}
		<Button icon="refresh" loading={running} onclick={run}>Run again</Button>
	{/snippet}
</PageHeader>

<p class="visually-hidden" role="status">{running ? 'Running checks…' : report ? `Checks complete: ${report.summary.pass} passing, ${report.summary.warn} warnings, ${report.summary.fail} failing` : ''}</p>

{#if report}
	<div class="grid-kpi">
		<Kpi icon="check" label="Passing" value={report.summary.pass} tone="success" />
		<Kpi icon="alert" label="Warnings" value={report.summary.warn} tone="warning" />
		<Kpi icon="x" label="Failing" value={report.summary.fail} tone="danger" />
		<Kpi icon="clock" label="Generated" value={relativeTime(report.generated_at)} hint="ula doctor --json" />
	</div>
	<div class="sections">
		{#each report.sections as s (s.id)}
			<Card title={s.title} padded={false}>
				<ul class="checks">
					{#each s.checks as c (c.id)}
						<li class={c.status}>
							<span class="ic" aria-hidden="true"><Icon name={ICON[c.status]} size={14} /></span>
							<div>
								<div><span class="visually-hidden">{LABEL[c.status]}:{' '}</span>{c.title}</div>
								{#if c.detail}<div class="muted small">{c.detail}</div>{/if}
								{#if c.fix}<div class="fix"><CodeBlock code={c.fix} label="Suggested fix" /></div>{/if}
							</div>
						</li>
					{/each}
				</ul>
			</Card>
		{/each}
	</div>
{/if}

<style>
	.sections {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
		gap: var(--space-4);
		margin-top: var(--space-5);
	}
	.checks {
		list-style: none;
		margin: 0;
		padding: var(--space-2) 0;
	}
	li {
		display: flex;
		gap: var(--space-3);
		padding: var(--space-2) var(--space-5);
		font: var(--text-body);
	}
	.ic {
		--c: var(--success);
		flex-shrink: 0;
		width: 22px;
		height: 22px;
		display: grid;
		place-items: center;
		border: 1px solid color-mix(in srgb, var(--c) 50%, transparent);
		background: color-mix(in srgb, var(--c) 16%, transparent);
		color: var(--c);
	}
	.warn .ic { --c: var(--warning); }
	.fail .ic { --c: var(--danger); }
	.skip .ic { --c: var(--fg-subtle); }
	.skip { color: var(--fg-subtle); }
	.small { font: var(--text-caption); }
	.fix { margin-top: var(--space-2); }
	li > div { min-width: 0; flex: 1; }
</style>
