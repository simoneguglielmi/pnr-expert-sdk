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
