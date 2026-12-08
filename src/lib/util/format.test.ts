import { describe, expect, it } from 'vitest';
import { duration, relativeTime, splitSecretHandles } from './format.ts';

describe('format', () => {
	it('relativeTime', () => {
		const now = Date.parse('2026-12-08T12:00:00Z');
		expect(relativeTime('2026-12-08T11:55:00Z', now)).toBe('5 minutes ago');
		expect(relativeTime('2026-12-08T14:00:00Z', now)).toBe('in 2 hours');
		expect(relativeTime(undefined)).toBe('—');
	});
	it('duration', () => {
		expect(duration(420)).toBe('420 ms');
		expect(duration(2500)).toBe('2.5 s');
	});
	it('splitSecretHandles marks handles and masks', () => {
		expect(splitSecretHandles('psk={{ULA_SECRET:wifi_psk}} x [MASKED_SECRET]')).toEqual([
			{ text: 'psk=', secret: false },
			{ text: 'wifi_psk', secret: true },
			{ text: ' x ', secret: false },
			{ text: '[MASKED_SECRET]', secret: true }
		]);
	});
});
