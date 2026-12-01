import { MESSAGES } from "../config.js";
import {
	AbortedError,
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
	/** Caller signal: aborting it cancels the request and the body download. */
	readonly signal?: AbortSignal;
};

/**
 * Sends `payload` as JSON with a POST request and reads the JSON response.
 * Any HTTP status resolves: mapping statuses to errors is up to the caller.
 * Rejects only with a {@link TimeoutError}, an {@link AbortedError} (caller
 * `signal` aborted) or a {@link NetworkError}.
 */
export async function postJson(
	url: string,
	payload: unknown,
	{ headers, timeout, signal }: PostJsonOptions,
): Promise<HttpResponse> {
	const requestSignal = withTimeout(timeout, signal);
	try {
		const response = await fetch(url, {
			method: "POST",
			headers: { ...headers, "Content-Type": "application/json" },
			body: JSON.stringify(payload),
			signal: requestSignal,
		});
		const { ok, status, statusText } = response;
		return { ok, status, statusText, body: await readJsonBody(response) };
	} catch (error) {
		throw isCallerAbort(requestSignal, signal)
			? new AbortedError()
			: toTransportError(error);
	}
}

/** A signal that aborts when the timeout elapses or the caller signal aborts, whichever comes first. */
function withTimeout(timeout: number, signal?: AbortSignal): AbortSignal {
	const timeoutSignal = AbortSignal.timeout(timeout);
	return signal ? AbortSignal.any([timeoutSignal, signal]) : timeoutSignal;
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

/**
 * True when the request was cancelled by the caller signal rather than by the
 * timeout. `AbortSignal.any` keeps the reason of the first signal that fired,
 * so a caller abort landing just after the timeout is still a timeout. Checked
 * on the signal, not on the error: `fetch` rejects with the abort reason, which
 * can be any value (e.g. `controller.abort("navigated away")`).
 */
function isCallerAbort(
	requestSignal: AbortSignal,
	callerSignal?: AbortSignal,
): boolean {
	return (
		callerSignal?.aborted === true &&
		requestSignal.reason === callerSignal.reason
	);
}

function toTransportError(error: unknown): PnrError {
	return isNativeTimeout(error)
		? new TimeoutError()
		: new NetworkError(getErrorMessage(error, MESSAGES.UNKNOWN_NETWORK_ERROR));
}
