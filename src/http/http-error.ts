import * as v from "valibot";
import { API_ERROR_MARKERS, MESSAGES } from "../config.js";
import {
	InvalidJsonError,
	NoPnrProvidedError,
	PnrError,
	RequestLimitError,
	UnauthorizedError,
	UnprocessableEntryError,
} from "../errors.js";
import { PnrErrorResponseSchema } from "../schemas.js";
import type { HttpResponse } from "./transport.js";

/** Reads `error` from a PNR Expert error body, or `undefined` if the body has another shape. */
function readApiErrorMessage(body: unknown): string | undefined {
	const result = v.safeParse(PnrErrorResponseSchema, body);
	return result.success ? result.output.error : undefined;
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
	const message = readApiErrorMessage(body);

	switch (status) {
		case 400:
			return new InvalidJsonError(message);
		case 401:
			return message?.includes(API_ERROR_MARKERS.REQUEST_LIMIT)
				? new RequestLimitError(message)
				: new UnauthorizedError(message);
		case 422:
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
