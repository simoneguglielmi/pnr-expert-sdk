import { describe, expect, it } from "vitest";
import {
	InvalidJsonError,
	NoPnrProvidedError,
	PnrError,
	RequestLimitError,
	UnauthorizedError,
	UnprocessableEntryError,
} from "../../src/errors.js";
import { toHttpError } from "../../src/http/http-error.js";
import type { HttpResponse } from "../../src/http/transport.js";

function failed(status: number, body: unknown, statusText = ""): HttpResponse {
	return { ok: false, status, statusText, body };
}

describe("toHttpError", () => {
	it.each([
		[400, "Invalid JSON in request body", InvalidJsonError],
		[401, "Unauthorized PE433", UnauthorizedError],
		[401, "Request Limit Reached", RequestLimitError],
		[422, "No PNR Provided", NoPnrProvidedError],
		[422, "Unprocessable Entry PE398", UnprocessableEntryError],
	])(
		"maps %i %j to the matching error class",
		(status, message, ErrorClass) => {
			const error = toHttpError(failed(status, { error: message }));

			expect(error).toBeInstanceOf(ErrorClass);
			expect(error.message).toBe(message);
			expect(error.statusCode).toBe(status);
		},
	);

	it("returns a generic PnrError with the status for other statuses", () => {
		const error = toHttpError(failed(500, { error: "Internal Server Error" }));

		expect(error.constructor).toBe(PnrError);
		expect(error.message).toBe("Internal Server Error");
		expect(error.statusCode).toBe(500);
	});

	it("keeps the subclass default message when the body has no API message", () => {
		const error = toHttpError(failed(401, undefined));

		expect(error).toBeInstanceOf(UnauthorizedError);
		expect(error.message).toBe("Unauthorized PE433");
	});

	it("uses the status text when a generic error body is not an API error", () => {
		const error = toHttpError(failed(502, "<html>", "Bad Gateway"));

		expect(error.message).toBe("Bad Gateway");
		expect(error.statusCode).toBe(502);
	});

	it("falls back to a generic message without body or status text", () => {
		const error = toHttpError(failed(503, undefined));

		expect(error.message).toBe("Unknown API error");
		expect(error.statusCode).toBe(503);
	});
});
