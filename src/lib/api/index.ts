import type { UlaApi } from './contract.ts';
import { createHttpApi } from './http.ts';
import { createMockApi } from './mock/index.ts';

export * from './types.ts';
export * from './errors.ts';
export type { UlaApi } from './contract.ts';

const useMock = import.meta.env.VITE_ULA_MOCK === '1';

/** The live API (HTTP to ulad, or the mock daemon when VITE_ULA_MOCK=1). */
export const api: UlaApi = useMock ? createMockApi() : createHttpApi();

let previewApi: UlaApi | undefined;
/**
 * Mock data source for *planned* modules when connected to a real ulad that lacks
 * the endpoint. Lazily created so production bundles only pay for it when used.
 */
export function preview(): UlaApi {
	if (api.kind === 'mock') return api;
	previewApi ??= createMockApi();
	return previewApi;
}
