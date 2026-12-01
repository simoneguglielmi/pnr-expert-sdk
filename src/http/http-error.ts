import * as v from "valibot";
import {
	API_ERROR_MARKERS,
	API_TOKEN_ERROR_NAMES,
	MESSAGES,
} from "../config.js";
import {
	InvalidJsonError,
	NoPnrProvidedError,
	PnrError,
	RequestLimitError,
	UnauthorizedError,
	UnprocessableEntryError,
} from "../errors.js";
import { PnrErrorResponseSchema } from "../schemas.js";
import type { PnrErrorResponse } from "../types.js";
import type { HttpResponse } from "./transport.js";

/** Reads a PNR Expert error body, or `undefined` if the body has another shape. */
function readApiError(body: unknown): PnrErrorResponse | undefined {
	const result = v.safeParse(PnrErrorResponseSchema, body);
	return result.success ? result.output : undefined;
}

/** True when the error detail is a jsonwebtoken error, i.e. the token is wrong. */
function isTokenError(detail: string | undefined): boolean {
	return (
		detail !== undefined &&
		API_TOKEN_ERROR_NAMES.some((name) => detail.includes(name))
	);
}

/**
 * Maps a failed (non-2xx) response to the matching {@link PnrError} subclass.
 * When the body has no API message, the subclasses keep their default
 * messages and a generic `PnrError` uses the HTTP status text.
 */
export function toHttpError({
	status,
	statusText,
	body,
}: HttpResponse): PnrError {
	const apiError = readApiError(body);
	const message = apiError?.error;

	switch (status) {
		case 400:
			return new InvalidJsonError(message);
		case 401:
			return message?.includes(API_ERROR_MARKERS.REQUEST_LIMIT)
				? new RequestLimitError(message)
				: new UnauthorizedError(message);
		case 422:
			if (isTokenError(apiError?.errorMessage)) {
				// The API's PE398 text would hide the auth failure: use the default.
				return new UnauthorizedError(undefined, status);
			}
			return message?.includes(API_ERROR_MARKERS.NO_PNR)
				? new NoPnrProvidedError(message)
				: new UnprocessableEntryError(message);
		default:
			return new PnrError(
				message ?? (statusText || MESSAGES.UNKNOWN_API_ERROR),
				status,
			);
	}
}
