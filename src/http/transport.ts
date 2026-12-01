import { MESSAGES } from "../config.js";
import {
	getErrorMessage,
	isNativeTimeout,
	NetworkError,
	type PnrError,
	TimeoutError,
} from "../errors.js";

/** Status and body of an HTTP response; `body` is `undefined` when it is not JSON. */
export type HttpResponse = {
	readonly ok: boolean;
	readonly status: number;
	readonly statusText: string;
	readonly body: unknown;
};

export type PostJsonOptions = {
	/** Extra headers, e.g. `Authorization`. `Content-Type` is always JSON. */
	readonly headers?: Readonly<Record<string, string>>;
	/** Timeout in milliseconds, covering both the request and the body download. */
	readonly timeout: number;
};

/**
 * Sends `payload` as JSON with a POST request and reads the JSON response.
 * Any HTTP status resolves: mapping statuses to errors is up to the caller.
 * Rejects only with a {@link TimeoutError} or a {@link NetworkError}.
 */
export async function postJson(
	url: string,
	payload: unknown,
	{ headers, timeout }: PostJsonOptions,
): Promise<HttpResponse> {
	try {
		const response = await fetch(url, {
			method: "POST",
			headers: { ...headers, "Content-Type": "application/json" },
			body: JSON.stringify(payload),
			signal: AbortSignal.timeout(timeout),
		});
		const { ok, status, statusText } = response;
		return { ok, status, statusText, body: await readJsonBody(response) };
	} catch (error) {
		throw toTransportError(error);
	}
}

/**
 * Reads the body as JSON. Returns `undefined` for empty or non-JSON bodies
 * (e.g. an HTML 502 page from a proxy), so that the HTTP status is not lost:
 * the caller turns it into the right error.
 */
async function readJsonBody(response: Response): Promise<unknown> {
	const text = await response.text();
	if (!text) return undefined;
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
}

function toTransportError(error: unknown): PnrError {
	return isNativeTimeout(error)
		? new TimeoutError()
		: new NetworkError(getErrorMessage(error, MESSAGES.UNKNOWN_NETWORK_ERROR));
}
