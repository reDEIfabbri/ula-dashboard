/** Raised on 401 so the shell can route to the login gate. */
export class UnauthorizedError extends Error {
	constructor(message = 'Operator authentication required') {
		super(message);
		this.name = 'UnauthorizedError';
	}
}

/** Raised when a proposed endpoint is not implemented by the connected ulad yet. */
export class NotAvailableError extends Error {
	constructor(public readonly feature: string) {
		super(`ulad does not provide "${feature}" yet`);
		this.name = 'NotAvailableError';
	}
}

export class ApiError extends Error {
	constructor(
		public readonly status: number,
		message: string
	) {
		super(message);
		this.name = 'ApiError';
	}
}

/** ulad's 429 / quota responses and network failures share this to drive retry UI. */
export function isRetryable(err: unknown): boolean {
	return err instanceof ApiError && (err.status === 429 || err.status === 503 || err.status >= 500);
}
