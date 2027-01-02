import { describe, expect, it } from 'vitest';
import { PROVIDERS, isFreeModel } from './providers.ts';

describe('isFreeModel', () => {
	it('knows the free models of OpenRouter', () => {
		expect(isFreeModel('openrouter', 'nvidia/nemotron-3.5-super-vl:free ')).toBe(true);
		expect(isFreeModel('openrouter', '~anthropic/claude-sonnet-latest')).toBe(false);
		expect(isFreeModel('openrouter', '')).toBe(false);
		// A tag of a local model, not a price.
		expect(isFreeModel('local_lan', 'mymodel:free')).toBe(false);
	});
	it('a free model is never the first suggestion', () => {
		for (const p of PROVIDERS) expect(isFreeModel(p.id, p.models[0] ?? '')).toBe(false);
	});
});
