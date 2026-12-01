import { vi } from "vitest";

/** Builds a real `Response` with a JSON body, as `fetch` would resolve it. */
export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
	return new Response(JSON.stringify(body), init);
}

/**
 * Mocks `fetch` to resolve a fresh JSON `Response` on every call
 * (a `Response` body can be read only once).
 */
export function mockFetchJson(body: unknown, init: ResponseInit = {}) {
	return vi
		.spyOn(globalThis, "fetch")
		.mockImplementation(async () => jsonResponse(body, init));
}

/**
 * Mocks `fetch` to never resolve and to reject with `signal.reason` once the
 * request signal aborts, like the native `fetch` (immediately if it already is).
 */
export function mockFetchPending() {
	return vi.spyOn(globalThis, "fetch").mockImplementation(
		(_url, init) =>
			new Promise((_resolve, reject) => {
				const signal = init?.signal;
				if (signal?.aborted) return reject(signal.reason);
				signal?.addEventListener("abort", () => reject(signal.reason));
			}),
	);
}
