import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/errors.ts';
import { createMockApi } from '../api/mock/index.ts';
import { BRAIN_KEY_NAMES, bindingsByName, displayTarget, internalSecretNames, normalizeTarget, validateBinding } from './vault-bindings.ts';

const ok = { name: 'wifi_psk', target: 'NetworkManager/system-connections/Home.nmconnection', ssid: 'Home' };

/** Cases from NormalizeBinding (UserLevelAssistant internal/dlp/bindings.go). */
describe('validateBinding', () => {
	it('accepts a valid binding, with or without /etc/ and an EAP domain', () => {
		expect(validateBinding(ok)).toEqual({});
		expect(validateBinding({ ...ok, target: '/etc/NetworkManager/system-connections/*.nmconnection' })).toEqual({});
		expect(validateBinding({ ...ok, domain: 'radius.example.org' })).toEqual({});
	});

	it('rejects bad names, including ones longer than 47', () => {
		expect(validateBinding({ ...ok, name: '' }).name).toBeDefined();
		expect(validateBinding({ ...ok, name: 'a b' }).name).toBeDefined();
		expect(validateBinding({ ...ok, name: 'x'.repeat(47) }).name).toBeUndefined();
		expect(validateBinding({ ...ok, name: 'x'.repeat(48) }).name).toMatch(/47/);
	});

	it.each([
		['', 'empty'],
		['/NetworkManager/x', 'absolute after /etc/'],
		['NetworkManager//x', 'double slash'],
		['NetworkManager/../shadow', '..'],
		['./x', '.'],
		['NetworkManager/[ab].nmconnection', 'bracket'],
		['Network\\Manager', 'backslash'],
		['a\nb', 'control character'],
		['x'.repeat(201), 'too long']
	])('rejects target %j (%s)', (target) => {
		expect(validateBinding({ ...ok, target }).target).toBeDefined();
	});

	it('requires an SSID of 1 to 32 bytes (bytes, not characters)', () => {
		expect(validateBinding({ ...ok, ssid: '' }).ssid).toBeDefined();
		expect(validateBinding({ ...ok, ssid: 'x'.repeat(32) }).ssid).toBeUndefined();
		expect(validateBinding({ ...ok, ssid: 'x'.repeat(33) }).ssid).toBeDefined();
		expect(validateBinding({ ...ok, ssid: 'é'.repeat(16) }).ssid).toBeUndefined(); // 32 bytes
		expect(validateBinding({ ...ok, ssid: 'é'.repeat(17) }).ssid).toBeDefined(); // 34 bytes
		expect(validateBinding({ ...ok, ssid: ' Café Wi-Fi ' }).ssid).toBeUndefined(); // spaces are legal
		expect(validateBinding({ ...ok, ssid: 'a\tb' }).ssid).toBeDefined();
	});

	it('checks the EAP domain is a host name', () => {
		for (const domain of ['.example.org', 'a..b', 'radius_1.example', 'x y', 'a'.repeat(128)]) {
			expect(validateBinding({ ...ok, domain }).domain, domain).toBeDefined();
		}
	});
});

describe('binding helpers', () => {
	it('stores targets without /etc/ and shows them with it', () => {
		expect(normalizeTarget('/etc/NetworkManager/x')).toBe('NetworkManager/x');
		expect(normalizeTarget('NetworkManager/x')).toBe('NetworkManager/x');
		expect(displayTarget('NetworkManager/x')).toBe('/etc/NetworkManager/x');
	});

	it('takes ulad\'s own secrets from internal_secret_names (G5), even an empty list', () => {
		const s = internalSecretNames({ internal_secret_names: ['gemini_oauth_access_token', 'openai_api_key'] });
		expect(s.has('gemini_oauth_access_token')).toBe(true);
		expect(s.has('gemini_api_key')).toBe(false); // ulad's list wins over the local table
		expect(internalSecretNames({ internal_secret_names: [] }).size).toBe(0);
	});

	it('falls back to the local provider-key list for older ulad', () => {
		expect([...BRAIN_KEY_NAMES].sort()).toEqual(['gemini_api_key', 'llm_api_key', 'openai_api_key', 'openrouter_api_key']);
		expect(internalSecretNames({})).toBe(BRAIN_KEY_NAMES);
		expect(internalSecretNames(null)).toBe(BRAIN_KEY_NAMES);
		expect(internalSecretNames(undefined).has('wifi_psk')).toBe(false);
	});

	it('groups bindings by secret and tolerates a missing array (older ulad)', () => {
		const m = bindingsByName([ok, { ...ok, target: 'a' }, { ...ok, name: 'eap_pw' }]);
		expect(m.get('wifi_psk')).toHaveLength(2);
		expect(m.get('eap_pw')).toHaveLength(1);
		expect(bindingsByName(undefined).size).toBe(0);
		expect(bindingsByName(null).size).toBe(0);
	});
});

describe('mock ulad bind/unbind (same contract as /api/secret/bind|unbind)', () => {
	it('binds, replaces the same name+target, unbinds, and drops bindings with the secret', async () => {
		const api = createMockApi();
		const bindings = async () => (await api.system.snapshot()).secret_bindings ?? [];

		const b = await api.vault.bind({ ...ok, target: '/etc/' + ok.target });
		expect(b.target).toBe(ok.target);
		await api.vault.bind({ ...ok, ssid: 'Home5G' });
		expect((await bindings()).filter((x) => x.name === 'wifi_psk' && x.target === ok.target)).toEqual([{ ...ok, ssid: 'Home5G' }]);

		await expect(api.vault.bind({ ...ok, name: 'nope' })).rejects.toMatchObject({ status: 404 });
		await expect(api.vault.bind({ ...ok, ssid: '' })).rejects.toBeInstanceOf(ApiError);

		expect(await api.vault.unbind('wifi_psk', '/etc/' + ok.target)).toBe(1);
		await api.vault.bind(ok);
		await api.vault.remove('wifi_psk');
		expect((await bindings()).some((x) => x.name === 'wifi_psk')).toBe(false);
	});

	it('lists ulad\'s own secrets and refuses to bind them, as ulad a569c60 does', async () => {
		const api = createMockApi();
		const snap = await api.system.snapshot();
		expect(snap.internal_secret_names).toEqual(['gemini_api_key', 'openai_oauth_refresh_token', 'openrouter_api_key']);
		for (const n of snap.internal_secret_names ?? []) expect(snap.secret_names).toContain(n);
		await expect(api.vault.bind({ ...ok, name: 'gemini_api_key' })).rejects.toMatchObject({ status: 400, message: expect.stringMatching(/used by ulad itself/) });
	});
});
