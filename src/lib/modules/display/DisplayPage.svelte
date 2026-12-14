<script lang="ts">
	import { api, type GuiActionResult, type GuiTool } from '../../api/index.ts';
	import { daemon } from '../../stores/daemon.svelte.ts';
	import { toasts } from '../../stores/toasts.svelte.ts';
	import Button from '../../ui/Button.svelte';
	import Card from '../../ui/Card.svelte';
	import CodeBlock from '../../ui/CodeBlock.svelte';
	import Field from '../../ui/Field.svelte';
	import PageHeader from '../../ui/PageHeader.svelte';
	import DisplayViewport from './DisplayViewport.svelte';

	const PERCEPTION: { label: string; args: string[] }[] = [
		{ label: 'X11 window tree', args: ['--tree'] },
		{ label: 'Widgets', args: ['--widgets'] },
		{ label: 'tmux pane', args: ['--pane'] },
		{ label: 'Panel diff', args: ['--diff'] }
	];
	const WIDGETS = [
		{ id: '#1', label: 'Apply' },
		{ id: '#3', label: 'Diagnostics' },
		{ id: '#4', label: 'Audio' },
		{ id: '#5', label: 'Firewall' }
	];

	let output = $state<GuiActionResult | null>(null);
	let running = $state<string | null>(null);
	let customTool = $state<GuiTool>('ula-see');
	let customArgs = $state('');

	async function run(tool: GuiTool, args: string[]) {
		running = `${tool} ${args.join(' ')}`;
		const r = await toasts.run(tool, () => api.display.action(tool, args));
		if (r) output = r;
		running = null;
	}

	function runCustom(e: SubmitEvent) {
		e.preventDefault();
		const args = [...customArgs.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? '');
		void run(customTool, args);
	}

	// Players can't log in, so ulad also accepts the operator token as ?token=
	// on the stream routes. Never fill in the real token here: the URL is a credential.
	const vlcUrl = $derived(`${location.origin}${api.display.mpegtsUrl()}?token=<ula token>`);
</script>

<PageHeader
	title="Live desktop"
	description="The agent works on its own isolated Xvfb :99 + i3 session, never your real mouse or keyboard. Streams run only while someone is watching."
/>

<div class="layout">
	<div class="stack">
		<DisplayViewport />
		<div class="viewers muted">
			{daemon.snapshot?.active_viewers ?? 0} active viewer(s) · ffmpeg x11grab -draw_mouse 1 · 1280×720
		</div>
	</div>

	<div class="stack side">
		<Card title="Perceive" subtitle="ula-see — read-only, Tier A">
			<div class="btns">
				{#each PERCEPTION as p (p.label)}
					<Button size="sm" icon="eye" loading={running === `ula-see ${p.args.join(' ')}`} onclick={() => run('ula-see', p.args)}>{p.label}</Button>
				{/each}
			</div>
		</Card>

		<Card title="Act" subtitle="ula-gui — human-kinematics pointer on :99">
			<div class="btns">
				{#each WIDGETS as w (w.id)}
					<Button size="sm" icon="pointer" onclick={() => run('ula-gui', ['--trace-kinematics', 'click', w.id])}>
						Click {w.id} {w.label}<span class="visually-hidden">{' '}on :99</span>
					</Button>
				{/each}
			</div>
			<form class="custom" onsubmit={runCustom}>
				<Field id="gui-tool" label="Tool">
					<select id="gui-tool" bind:value={customTool}>
						<option value="ula-see">ula-see</option>
						<option value="ula-gui">ula-gui</option>
					</select>
				</Field>
				<Field id="gui-args" label="Arguments">
					<input id="gui-args" class="mono" placeholder="--trace-kinematics click #1" bind:value={customArgs} />
				</Field>
				<Button type="submit" variant="primary" size="sm" icon="play">Run</Button>
			</form>
		</Card>

		<Card title="Watch elsewhere">
			<div class="stack ext">
				<div>
					<div class="muted small">VLC (MPEG-TS)</div>
					<code>{vlcUrl}</code>
					<div class="muted small">Replace &lt;ula token&gt; with the output of <code>ula token</code>. Anyone with the full URL can watch.</div>
				</div>
				<div>
					<div class="muted small">VNC (loopback only)</div>
					<code>127.0.0.1:5900</code>
					<div class="muted small">Password: <code>cat /run/ula/x11/vnc.passwd</code> (ula-operator group)</div>
				</div>
			</div>
		</Card>
	</div>
</div>

<!-- Announce helper completion; the output itself is in the code block below. -->
<p class="visually-hidden" role="status">
	{running ? `Running ${running}` : output ? `${output.tool} finished with exit code ${output.exit_code}. Output below.` : ''}
</p>

{#if output}
	<div class="out">
		<CodeBlock code={`$ ${output.tool} ${output.args.join(' ')}\n[rc=${output.exit_code}]\n\n${output.output}`} label="Helper output (DLP-scrubbed)" />
	</div>
{/if}

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 340px;
		gap: var(--space-5);
		align-items: start;
	}
	.viewers {
		font: var(--text-caption);
		font-family: var(--font-mono);
	}
	.btns {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
	.custom {
		display: grid;
		grid-template-columns: 110px 1fr;
		gap: var(--space-2);
		align-items: end;
		margin-top: var(--space-4);
		padding-top: var(--space-4);
		border-top: 1px solid var(--border);
	}
	.custom :global(button) {
		grid-column: 1 / -1;
	}
	.small {
		font: var(--text-caption);
	}
	.ext {
		gap: var(--space-3);
	}
	.ext code {
		word-break: break-all;
	}
	.out {
		margin-top: var(--space-5);
	}
	@media (max-width: 1100px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>
