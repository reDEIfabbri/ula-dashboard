import type { BrainBackend } from '../api/types.ts';

export interface ProviderPreset {
	id: string;
	backend: BrainBackend;
	label: string;
	blurb: string;
	baseUrl?: string;
	vaultKey?: string;
	models: string[];
	strictLocal?: boolean;
	/** cli_bridge presets */
	cliBinary?: string;
	cliArgs?: string[];
}

/** Mirrors internal/brain ProviderDefaults + the POC provider submenus. */
export const PROVIDERS: ProviderPreset[] = [
	{ id: 'gemini', backend: 'http_api', label: 'Gemini API', blurb: 'Google AI Studio, per-model quota buckets.', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', vaultKey: 'gemini_api_key', models: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro', 'gemini-2.0-flash', 'gemma-3-27b-it'] },
	{ id: 'openai', backend: 'http_api', label: 'OpenAI', blurb: 'OpenAI-compatible chat completions.', baseUrl: 'https://api.openai.com/v1', vaultKey: 'openai_api_key', models: ['gpt-4o-mini', 'gpt-4o', 'o3-mini'] },
	{ id: 'openrouter', backend: 'http_api', label: 'OpenRouter', blurb: 'One key, many model vendors.', baseUrl: 'https://openrouter.ai/api/v1', vaultKey: 'openrouter_api_key', models: ['anthropic/claude-3.7-sonnet', 'google/gemini-2.5-flash', 'deepseek/deepseek-chat-v3-0324', 'qwen/qwen-2.5-coder-32b-instruct'] },
	{ id: 'local_lan', backend: 'local_lan', label: 'Local / LAN', blurb: 'Ollama or llama.cpp on RFC1918 / Tailscale. Strict-local capable.', baseUrl: 'http://127.0.0.1:11434/v1', vaultKey: 'llm_api_key', models: ['qwen2.5-coder:7b'], strictLocal: true },
	{ id: 'cli_bridge', backend: 'cli_bridge', label: 'Subscription CLI', blurb: 'Flat-rate CLIs (Claude, ChatGPT, Google AI Pro) in brain-only mode.', models: [] },
	{ id: 'oauth_device', backend: 'oauth_device', label: 'OAuth device login', blurb: 'RFC 8628 code flow; refresh token stays in the root vault.', models: [] },
	{ id: 'demo', backend: 'demo', label: 'Demo', blurb: 'Deterministic scripted brain for demos and tests.', models: [] }
];

/** Exact presets from the Milestone-1 dashboard (internal/webui syncCLIPreset). */
export const CLI_PRESETS: { id: string; label: string; binary: string; args: string[] }[] = [
	{ id: 'agy', label: 'Google AI Pro — Antigravity CLI', binary: 'agy', args: ['--sandbox', '-p', ''] },
	{ id: 'agy_pro', label: 'Google AI Pro — Antigravity (gemini-2.5-pro)', binary: 'agy', args: ['--sandbox', '--model', 'gemini-2.5-pro', '-p', ''] },
	{ id: 'claude', label: 'Claude Pro / Max', binary: 'claude', args: ['-p', '--tools', '', '--output-format', 'json'] },
	{ id: 'codex', label: 'ChatGPT Plus / Pro (codex)', binary: 'codex', args: ['exec', '-'] },
	{ id: 'ollama', label: 'Local Ollama CLI', binary: 'ollama', args: ['run', 'qwen2.5-coder:7b'] },
	{ id: 'gemini_legacy', label: 'Legacy Gemini CLI (Workspace)', binary: 'gemini', args: ['-p', ''] }
];
