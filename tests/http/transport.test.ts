import { describe, expect, it, vi } from "vitest";
import { NetworkError, TimeoutError } from "../../src/errors.js";
import { postJson } from "../../src/http/transport.js";
import { mockFetchJson } from "../mocks/http.js";

const URL = "https://api.test/resource";
const OPTIONS = { timeout: 1000 };

function mockFetchText(text: string, init: ResponseInit = {}) {
	return vi
		.spyOn(globalThis, "fetch")
		.mockImplementation(async () => new Response(text, init));
}

describe("postJson", () => {
	it("sends the payload as a JSON POST with the given headers", async () => {
		const fetchSpy = mockFetchJson({});

		await postJson(
			URL,
			{ pnr: "ABC" },
			{
				...OPTIONS,
				headers: { Authorization: "Bearer token" },
			},
		);

		expect(fetchSpy).toHaveBeenCalledWith(URL, {
			method: "POST",
			headers: {
				Authorization: "Bearer token",
				"Content-Type": "application/json",
			},
			body: JSON.stringify({ pnr: "ABC" }),
			signal: expect.any(AbortSignal),
		});
	});

	it("always sends JSON, even if the caller passes another Content-Type", async () => {
		const fetchSpy = mockFetchJson({});

		await postJson(
			URL,
			{},
			{
				...OPTIONS,
				headers: { "Content-Type": "text/plain" },
			},
		);

		const headers = fetchSpy.mock.lastCall?.[1]?.headers;
		expect(headers).toEqual({ "Content-Type": "application/json" });
	});

	it("returns status and parsed JSON body", async () => {
		mockFetchJson({ hello: "world" }, { status: 201, statusText: "Created" });

		await expect(postJson(URL, {}, OPTIONS)).resolves.toEqual({
			ok: true,
			status: 201,
			statusText: "Created",
			body: { hello: "world" },
		});
	});

	it("resolves non-2xx responses instead of rejecting", async () => {
		mockFetchJson({ error: "Nope" }, { status: 401 });

		const response = await postJson(URL, {}, OPTIONS);

		expect(response.ok).toBe(false);
		expect(response.status).toBe(401);
		expect(response.body).toEqual({ error: "Nope" });
	});

	it("keeps the status and returns an undefined body for non-JSON responses", async () => {
		mockFetchText("<html>Bad Gateway</html>", {
			status: 502,
			statusText: "Bad Gateway",
		});

		await expect(postJson(URL, {}, OPTIONS)).resolves.toEqual({
			ok: false,
			status: 502,
			statusText: "Bad Gateway",
			body: undefined,
		});
	});

	it("returns an undefined body for empty responses", async () => {
		mockFetchText("");

		const { body } = await postJson(URL, {}, OPTIONS);

		expect(body).toBeUndefined();
	});

	it("rejects with TimeoutError when the timeout elapses", async () => {
		vi.spyOn(globalThis, "fetch").mockImplementation(
			(_url, init) =>
				new Promise((_resolve, reject) => {
					const signal = init?.signal;
					signal?.addEventListener("abort", () => reject(signal.reason));
				}),
		);

		await expect(postJson(URL, {}, { timeout: 5 })).rejects.toBeInstanceOf(
			TimeoutError,
		);
	});

	it.each(["AbortError", "TimeoutError"])(
		"rejects with TimeoutError for a native %s",
		async (name) => {
			vi.spyOn(globalThis, "fetch").mockRejectedValue(
				new DOMException("aborted", name),
			);

			await expect(postJson(URL, {}, OPTIONS)).rejects.toBeInstanceOf(
				TimeoutError,
			);
		},
	);

	it("rejects with NetworkError carrying the original message", async () => {
		vi.spyOn(globalThis, "fetch").mockRejectedValue(
			new TypeError("fetch failed"),
		);

		const error = await postJson(URL, {}, OPTIONS).catch((e: unknown) => e);

		expect(error).toBeInstanceOf(NetworkError);
		expect((error as NetworkError).message).toBe("fetch failed");
	});

	it("rejects with a readable NetworkError for non-Error rejections", async () => {
		vi.spyOn(globalThis, "fetch").mockRejectedValue({});

		const error = await postJson(URL, {}, OPTIONS).catch((e: unknown) => e);

		expect(error).toBeInstanceOf(NetworkError);
		expect((error as NetworkError).message).toBe("Unknown network error");
	});
});
