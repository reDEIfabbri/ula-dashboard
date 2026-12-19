import type { DaemonSnapshot, SecretBinding } from '../api/types.ts';
import { PROVIDERS } from './providers.ts';

/**
 * Fallback for ulad builds older than a569c60, which do not send `internal_secret_names`:
 * the LLM provider keys from the local provider table.
 */
export const BRAIN_KEY_NAMES: ReadonlySet<string> = new Set(PROVIDERS.flatMap((p) => (p.vaultKey ? [p.vaultKey] : [])));

/**
 * Secrets ulad uses itself (LLM API keys, OAuth tokens). They are never written into /etc, ulad
 * refuses to bind them, and they must not get the "unbound" warning. ulad ≥ a569c60 says which
 * ones they are (`DaemonSnapshot.internal_secret_names`); older builds fall back to BRAIN_KEY_NAMES.
 */
export function internalSecretNames(snapshot: Pick<DaemonSnapshot, 'internal_secret_names'> | null | undefined): ReadonlySet<string> {
	const names = snapshot?.internal_secret_names;
	return Array.isArray(names) ? new Set(names) : BRAIN_KEY_NAMES;
}

/**
 * Mirror of NormalizeBinding in UserLevelAssistant internal/dlp/bindings.go (checked at 6d0fff6),
 * so the form can point at a mistake before sending. ulad stays the authority: its 400 text is
 * always shown as is.
 */

/** Secrets can be stored with names up to 64 characters, but only bound up to 47. */
export const BIND_NAME_MAX = 47;

const NAME_RE = /^[a-zA-Z0-9_.-]+$/;
const DOMAIN_RE = /^[a-zA-Z0-9.-]+$/;

const bytes = (s: string) => new TextEncoder().encode(s).length;
const CONTROL_RE = /[\u0000-\u001f\u007f]/;

export type BindingErrors = Partial<Record<keyof SecretBinding, string>>;

/** Strips a leading "/etc/" the way ulad stores it. */
export const normalizeTarget = (target: string) => target.replace(/^\/etc\//, '');

/** How a stored target is shown: always as an absolute /etc path. */
export const displayTarget = (target: string) => `/etc/${target}`;

export function validateBinding(b: SecretBinding): BindingErrors {
	const errors: BindingErrors = {};

	if (!NAME_RE.test(b.name) || b.name.length > BIND_NAME_MAX) {
		errors.name = b.name.length > BIND_NAME_MAX
			? `Only secrets with names of up to ${BIND_NAME_MAX} characters can be bound.`
			: 'Choose a stored secret.';
	}

	const t = normalizeTarget(b.target);
	if (!t || t.length > 200 || t.startsWith('/') || t.includes('//')) {
		errors.target = 'A path or glob under /etc, e.g. NetworkManager/system-connections/Home.nmconnection';
	} else if (t.split('/').some((seg) => seg === '' || seg === '.' || seg === '..')) {
		errors.target = 'No empty, . or .. path parts.';
	} else if (CONTROL_RE.test(t) || /[\\[\]]/.test(t)) {
		errors.target = 'No control characters, backslashes or brackets.';
	}

	if (!b.ssid || bytes(b.ssid) > 32) {
		errors.ssid = 'An SSID of 1 to 32 bytes is required: secrets can only go into Wi-Fi profiles.';
	} else if (CONTROL_RE.test(b.ssid)) {
		errors.ssid = 'No control characters.';
	}

	const d = b.domain ?? '';
	if (d) {
		if (d.length > 127) errors.domain = 'At most 127 characters.';
		else if (!DOMAIN_RE.test(d) || d.startsWith('.') || d.includes('..')) errors.domain = 'A host name: letters, digits, "." and "-".';
	}
	return errors;
}

/** Bindings grouped by secret name, in ulad's order. */
export function bindingsByName(bindings: readonly SecretBinding[] | null | undefined): Map<string, SecretBinding[]> {
	const m = new Map<string, SecretBinding[]>();
	for (const b of bindings ?? []) m.set(b.name, [...(m.get(b.name) ?? []), b]);
	return m;
}
