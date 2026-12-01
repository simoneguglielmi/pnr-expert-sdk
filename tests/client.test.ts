import { describe, expect, it, vi } from "vitest";
import { PnrClient } from "../src/client.js";
import {
	AbortedError,
	InvalidJsonError,
	NetworkError,
	NoPnrProvidedError,
	RequestLimitError,
	TimeoutError,
	UnauthorizedError,
	UnprocessableEntryError,
	ValidationError,
} from "../src/errors.js";
import { mockFetchJson, mockFetchPending } from "./mocks/http.js";
import { mockSuccessResponse, samplePnr } from "./mocks/pnr.js";

describe("PnrClient", () => {
	describe("constructor", () => {
		it("should create client with required token", () => {
			const client = new PnrClient({ token: "test-token" });
			expect(client).toBeInstanceOf(PnrClient);
		});

		it("should return error as err when token is missing", () => {
			expect(() => new PnrClient({ token: "" })).toThrow("Token is required");
		});

		it("should accept custom baseUrl", () => {
			const client = new PnrClient({
				token: "test-token",
				baseUrl: "https://custom.api.com",
			});
			expect(client).toBeInstanceOf(PnrClient);
		});

		it("should accept custom timeout", () => {
			const client = new PnrClient({
				token: "test-token",
				timeout: 5000,
			});
			expect(client).toBeInstanceOf(PnrClient);
		});
	});

	describe("fetchPnr", () => {
		it("should successfully fetch and parse PNR", async () => {
			mockFetchJson(mockSuccessResponse);

			const client = new PnrClient({ token: "test-token" });
			const { err, data: result } = await client.fetchPnr(samplePnr);

			expect(err).toBeUndefined();
			if (err) return;
			expect(result.success).toBe(true);
			expect(result.data.flights).toHaveLength(1);
			expect(result.data.passengers).toHaveLength(2);
			expect(result.data.flights[0].flightNumber).toBe("BA282");
			expect(result.data.passengers[0].name).toBe("SMITH/JOHNMR");
		});

		it("should send correct headers", async () => {
			const mockFetch = mockFetchJson(mockSuccessResponse);

			const client = new PnrClient({ token: "my-secret-token" });
			await client.fetchPnr(samplePnr);

			expect(mockFetch).toHaveBeenCalledWith(
				"https://www.pnrexpert.com/api/v1/pnr",
				expect.objectContaining({
					method: "POST",
					body: JSON.stringify({ pnr: samplePnr }),
					headers: {
						Authorization: "Bearer my-secret-token",
						"Content-Type": "application/json",
					},
					signal: expect.any(AbortSignal),
				}),
			);
		});

		it("should use custom baseUrl", async () => {
			const mockFetch = mockFetchJson(mockSuccessResponse);

			const client = new PnrClient({
				token: "test-token",
				baseUrl: "https://custom.api.com",
			});
			await client.fetchPnr(samplePnr);

			expect(mockFetch).toHaveBeenCalledWith(
				"https://custom.api.com/api/v1/pnr",
				expect.any(Object),
			);
		});

		it("should return ValidationError as err for empty PNR", async () => {
			const client = new PnrClient({ token: "test-token" });

			expect((await client.fetchPnr("")).err).toBeInstanceOf(ValidationError);
			expect((await client.fetchPnr("")).err?.message).toBe(
				"Invalid PNR request",
			);
		});

		it("should return UnauthorizedError as err for 401 response", async () => {
			mockFetchJson({ error: "Unauthorized PE433" }, { status: 401 });

			const client = new PnrClient({ token: "invalid-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(
				UnauthorizedError,
			);
		});

		it("should return UnauthorizedError as err for the 422 the API sends on a wrong token", async () => {
			mockFetchJson(
				{
					error: "Unprocessable Entry PE398",
					errorMessage:
						'{"name":"JsonWebTokenError","message":"invalid signature"}',
				},
				{ status: 422 },
			);

			const client = new PnrClient({ token: "wrong-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(
				UnauthorizedError,
			);
		});

		it("should return RequestLimitError as err when quota exceeded", async () => {
			mockFetchJson({ error: "Request Limit Reached" }, { status: 401 });

			const client = new PnrClient({ token: "test-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(
				RequestLimitError,
			);
		});

		it("should return InvalidJsonError as err for 400 response", async () => {
			mockFetchJson(
				{
					error:
						"Invalid JSON in request body. Make sure your PNR is inside quotes and uses \\n for newlines.",
				},
				{ status: 400 },
			);

			const client = new PnrClient({ token: "test-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(
				InvalidJsonError,
			);
		});

		it("should return NoPnrProvidedError as err for 422 with no PNR message", async () => {
			mockFetchJson({ error: "No PNR Provided" }, { status: 422 });

			const client = new PnrClient({ token: "test-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(
				NoPnrProvidedError,
			);
		});

		it("should return UnprocessableEntryError as err for 422 response", async () => {
			mockFetchJson({ error: "Unprocessable Entry PE398" }, { status: 422 });

			const client = new PnrClient({ token: "test-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(
				UnprocessableEntryError,
			);
		});

		it("should return TimeoutError as err when request times out", async () => {
			vi.spyOn(globalThis, "fetch").mockImplementation(() => {
				const error = new Error("Aborted");
				error.name = "AbortError";
				return Promise.reject(error);
			});

			const client = new PnrClient({ token: "test-token", timeout: 100 });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(
				TimeoutError,
			);
		});

		it("should return AbortedError as err when the caller aborts", async () => {
			mockFetchPending();
			const controller = new AbortController();
			const client = new PnrClient({ token: "test-token" });

			const request = client.fetchPnr(samplePnr, { signal: controller.signal });
			controller.abort();

			expect((await request).err).toBeInstanceOf(AbortedError);
		});

		it("should pass the caller signal to fetch", async () => {
			const fetchSpy = mockFetchJson(mockSuccessResponse);
			const controller = new AbortController();
			const client = new PnrClient({ token: "test-token" });

			await client.fetchPnr(samplePnr, { signal: controller.signal });
			const sentSignal = fetchSpy.mock.lastCall?.[1]?.signal;
			controller.abort();

			expect(sentSignal?.aborted).toBe(true);
		});

		it("should return NetworkError as err for network failures", async () => {
			vi.spyOn(globalThis, "fetch").mockRejectedValue(
				new Error("Network failure"),
			);

			const client = new PnrClient({ token: "test-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(
				NetworkError,
			);
			expect((await client.fetchPnr(samplePnr)).err?.message).toBe(
				"Network failure",
			);
		});

		it("should return ValidationError as err for invalid API response format", async () => {
			mockFetchJson({ invalid: "response" });

			const client = new PnrClient({ token: "test-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(
				ValidationError,
			);
			expect((await client.fetchPnr(samplePnr)).err?.message).toBe(
				"Invalid API response format",
			);
		});

		it("should handle unknown error status codes", async () => {
			mockFetchJson({ error: "Internal Server Error" }, { status: 500 });

			const client = new PnrClient({ token: "test-token" });

			const { err: error } = await client.fetchPnr(samplePnr);
			expect(error?.message).toBe("Internal Server Error");
			expect(error?.statusCode).toBe(500);
		});
	});

	describe("fetchPnr edge cases", () => {
		it("normalizes the API success string to a boolean", async () => {
			mockFetchJson({ ...mockSuccessResponse, success: "Authorized" });

			const client = new PnrClient({ token: "test-token" });
			const { data } = await client.fetchPnr(samplePnr);

			expect(data?.success).toBe(true);
		});

		it("keeps the HTTP status when the error body is not JSON", async () => {
			vi.spyOn(globalThis, "fetch").mockImplementation(
				async () =>
					new Response("<html>Bad Gateway</html>", {
						status: 502,
						statusText: "Bad Gateway",
					}),
			);

			const client = new PnrClient({ token: "test-token" });
			const { err } = await client.fetchPnr(samplePnr);

			expect(err).not.toBeInstanceOf(NetworkError);
			expect(err?.statusCode).toBe(502);
			expect(err?.message).toBe("Bad Gateway");
		});

		it("returns ValidationError when a 2xx body is not JSON", async () => {
			vi.spyOn(globalThis, "fetch").mockImplementation(
				async () => new Response("OK"),
			);

			const client = new PnrClient({ token: "test-token" });
			const { err } = await client.fetchPnr(samplePnr);

			expect(err).toBeInstanceOf(ValidationError);
		});
	});

	describe("fetchPnr Result contract", () => {
		it("returns { data } on success", async () => {
			mockFetchJson(mockSuccessResponse);

			const client = new PnrClient({ token: "test-token" });
			const { err, data } = await client.fetchPnr(samplePnr);

			expect(err).toBeUndefined();
			expect(data?.data.flights[0].flightNumber).toBe("BA282");
		});

		it("returns { err } with the typed SDK error and never rejects", async () => {
			mockFetchJson({ error: "Unauthorized PE433" }, { status: 401 });

			const client = new PnrClient({ token: "invalid-token" });
			const { err, data } = await client.fetchPnr(samplePnr);

			expect(data).toBeUndefined();
			expect(err).toBeInstanceOf(UnauthorizedError);
			expect(err?.statusCode).toBe(401);
		});

		it("returns { err } for request validation errors", async () => {
			const client = new PnrClient({ token: "test-token" });
			const { err } = await client.fetchPnr("");

			expect(err).toBeInstanceOf(ValidationError);
		});

		it("resolves instead of rejecting on network failures", async () => {
			vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));

			const client = new PnrClient({ token: "test-token" });

			await expect(client.fetchPnr(samplePnr)).resolves.toEqual({
				err: expect.any(NetworkError),
			});
		});
	});
});
