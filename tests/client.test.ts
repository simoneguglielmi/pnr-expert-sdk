import { describe, expect, it, vi } from "vitest";
import { PnrClient } from "../src/client.js";
import {
	InvalidJsonError,
	NetworkError,
	NoPnrProvidedError,
	RequestLimitError,
	TimeoutError,
	UnauthorizedError,
	UnprocessableEntryError,
	ValidationError,
} from "../src/errors.js";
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
			vi.spyOn(globalThis, "fetch").mockResolvedValue({
				ok: true,
				json: () => Promise.resolve(mockSuccessResponse),
			} as Response);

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
			const mockFetch = vi.spyOn(globalThis, "fetch").mockResolvedValue({
				ok: true,
				json: () => Promise.resolve(mockSuccessResponse),
			} as Response);

			const client = new PnrClient({ token: "my-secret-token" });
			await client.fetchPnr(samplePnr);

			expect(mockFetch).toHaveBeenCalledWith(
				"https://www.pnrexpert.com/api/v1/pnr",
				expect.objectContaining({
					method: "POST",
					body: JSON.stringify({ pnr: samplePnr }),
				}),
			);

			const callArgs = mockFetch.mock.lastCall;
			const headers = callArgs?.[1]?.headers as Headers;
			expect(headers.get("Content-Type")).toBe("application/json");
			expect(headers.get("Authorization")).toBe("Bearer my-secret-token");
		});

		it("should use custom baseUrl", async () => {
			const mockFetch = vi.spyOn(globalThis, "fetch").mockResolvedValue({
				ok: true,
				json: () => Promise.resolve(mockSuccessResponse),
			} as Response);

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
			expect((await client.fetchPnr("")).err?.message).toBe("Invalid PNR request");
		});

		it("should return UnauthorizedError as err for 401 response", async () => {
			vi.spyOn(globalThis, "fetch").mockResolvedValue({
				ok: false,
				status: 401,
				json: () => Promise.resolve({ error: "Unauthorized PE433" }),
			} as Response);

			const client = new PnrClient({ token: "invalid-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(UnauthorizedError);
		});

		it("should return RequestLimitError as err when quota exceeded", async () => {
			vi.spyOn(globalThis, "fetch").mockResolvedValue({
				ok: false,
				status: 401,
				json: () => Promise.resolve({ error: "Request Limit Reached" }),
			} as Response);

			const client = new PnrClient({ token: "test-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(RequestLimitError);
		});

		it("should return InvalidJsonError as err for 400 response", async () => {
			vi.spyOn(globalThis, "fetch").mockResolvedValue({
				ok: false,
				status: 400,
				json: () =>
					Promise.resolve({
						error:
							"Invalid JSON in request body. Make sure your PNR is inside quotes and uses \\n for newlines.",
					}),
			} as Response);

			const client = new PnrClient({ token: "test-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(InvalidJsonError);
		});

		it("should return NoPnrProvidedError as err for 422 with no PNR message", async () => {
			vi.spyOn(globalThis, "fetch").mockResolvedValue({
				ok: false,
				status: 422,
				json: () => Promise.resolve({ error: "No PNR Provided" }),
			} as Response);

			const client = new PnrClient({ token: "test-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(NoPnrProvidedError);
		});

		it("should return UnprocessableEntryError as err for 422 response", async () => {
			vi.spyOn(globalThis, "fetch").mockResolvedValue({
				ok: false,
				status: 422,
				json: () => Promise.resolve({ error: "Unprocessable Entry PE398" }),
			} as Response);

			const client = new PnrClient({ token: "test-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(UnprocessableEntryError);
		});

		it("should return TimeoutError as err when request times out", async () => {
			vi.spyOn(globalThis, "fetch").mockImplementation(() => {
				const error = new Error("Aborted");
				error.name = "AbortError";
				return Promise.reject(error);
			});

			const client = new PnrClient({ token: "test-token", timeout: 100 });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(TimeoutError);
		});

		it("should return NetworkError as err for network failures", async () => {
			vi.spyOn(globalThis, "fetch").mockRejectedValue(
				new Error("Network failure"),
			);

			const client = new PnrClient({ token: "test-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(NetworkError);
			expect((await client.fetchPnr(samplePnr)).err?.message).toBe("Network failure");
		});

		it("should return ValidationError as err for invalid API response format", async () => {
			vi.spyOn(globalThis, "fetch").mockResolvedValue({
				ok: true,
				json: () => Promise.resolve({ invalid: "response" }),
			} as Response);

			const client = new PnrClient({ token: "test-token" });

			expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(ValidationError);
			expect((await client.fetchPnr(samplePnr)).err?.message).toBe("Invalid API response format");
		});

		it("should handle unknown error status codes", async () => {
			vi.spyOn(globalThis, "fetch").mockResolvedValue({
				ok: false,
				status: 500,
				json: () => Promise.resolve({ error: "Internal Server Error" }),
			} as Response);

			const client = new PnrClient({ token: "test-token" });

			const { err: error } = await client.fetchPnr(samplePnr);
			expect(error?.message).toBe("Internal Server Error");
			expect(error?.statusCode).toBe(500);
		});
	});

	describe("fetchPnr Result contract", () => {
		it("returns { data } on success", async () => {
			vi.spyOn(globalThis, "fetch").mockResolvedValue({
				ok: true,
				json: () => Promise.resolve(mockSuccessResponse),
			} as Response);

			const client = new PnrClient({ token: "test-token" });
			const { err, data } = await client.fetchPnr(samplePnr);

			expect(err).toBeUndefined();
			expect(data?.data.flights[0].flightNumber).toBe("BA282");
		});

		it("returns { err } with the typed SDK error and never rejects", async () => {
			vi.spyOn(globalThis, "fetch").mockResolvedValue({
				ok: false,
				status: 401,
				json: () => Promise.resolve({ error: "Unauthorized PE433" }),
			} as Response);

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
