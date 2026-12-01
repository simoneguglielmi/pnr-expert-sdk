import {
	ERROR_CLASS_MESSAGES,
	MAX_ERROR_CAUSE_DEPTH,
	MESSAGES,
	NATIVE_TIMEOUT_ERROR_NAMES,
} from "./config.js";
import type { ErrorCode, ErrorSummary } from "./types.js";

/**
 * Base error class for PNR Expert SDK errors
 */
export class PnrError extends Error {
	constructor(
		message: string,
		public readonly statusCode?: number,
	) {
		super(message);
		this.name = "PnrError";
	}
}

/**
 * Error thrown when the token is missing or wrong. The API answers 401 for a
 * missing token but 422 for a wrong one: `statusCode` keeps the real status.
 */
export class UnauthorizedError extends PnrError {
	constructor(
		message: string = ERROR_CLASS_MESSAGES.UNAUTHORIZED,
		statusCode = 401,
	) {
		super(message, statusCode);
		this.name = "UnauthorizedError";
	}
}

/**
 * Error thrown when the request limit has been reached (401)
 */
export class RequestLimitError extends PnrError {
	constructor(message: string = ERROR_CLASS_MESSAGES.REQUEST_LIMIT) {
		super(message, 401);
		this.name = "RequestLimitError";
	}
}

/**
 * Error thrown when the request body contains invalid JSON (400)
 */
export class InvalidJsonError extends PnrError {
	constructor(message: string = ERROR_CLASS_MESSAGES.INVALID_JSON) {
		super(message, 400);
		this.name = "InvalidJsonError";
	}
}

/**
 * Error thrown when no PNR is provided in the request (422)
 */
export class NoPnrProvidedError extends PnrError {
	constructor(message: string = ERROR_CLASS_MESSAGES.NO_PNR) {
		super(message, 422);
		this.name = "NoPnrProvidedError";
	}
}

/**
 * Error thrown when the entry is unprocessable (422)
 */
export class UnprocessableEntryError extends PnrError {
	constructor(message: string = ERROR_CLASS_MESSAGES.UNPROCESSABLE) {
		super(message, 422);
		this.name = "UnprocessableEntryError";
	}
}

/**
 * Error thrown when request validation fails
 */
export class ValidationError extends PnrError {
	constructor(
		message: string,
		public readonly issues: unknown[],
	) {
		super(message);
		this.name = "ValidationError";
	}
}

/**
 * Error thrown when the request times out
 */
export class TimeoutError extends PnrError {
	constructor(message: string = ERROR_CLASS_MESSAGES.TIMEOUT) {
		super(message);
		this.name = "TimeoutError";
	}
}

/**
 * Error thrown when the API answers successfully but recognizes no flight in
 * the PNR, e.g. segments pasted on a single line or surrounded by other text
 */
export class NoFlightsError extends PnrError {
	constructor(message: string = ERROR_CLASS_MESSAGES.NO_FLIGHTS) {
		super(message);
		this.name = "NoFlightsError";
	}
}

/**
 * Error thrown when the caller aborts the request through its `signal`
 */
export class AbortedError extends PnrError {
	constructor(message: string = ERROR_CLASS_MESSAGES.ABORTED) {
		super(message);
		this.name = "AbortedError";
	}
}

/**
 * Error thrown for network-related issues
 */
export class NetworkError extends PnrError {
	constructor(message: string) {
		super(message);
		this.name = "NetworkError";
	}
}

/** Returns the trimmed string, or `undefined` when it is not a non-empty string. */
function nonEmpty(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	return value.trim() || undefined;
}

/**
 * Reads a message from a thrown value: a string, an object with `message`
 * (Error, valibot issue) or with `error` (PNR Expert API error body). When the
 * message is empty, follows `cause` up to {@link MAX_ERROR_CAUSE_DEPTH} levels.
 */
function readMessage(value: unknown, depth = 0): string | undefined {
	if (typeof value === "string") return nonEmpty(value);
	if (
		typeof value !== "object" ||
		value === null ||
		depth > MAX_ERROR_CAUSE_DEPTH
	) {
		return undefined;
	}

	const { message, error, cause } = value as Record<string, unknown>;
	return (
		nonEmpty(message) ??
		nonEmpty(error) ??
		(cause === value ? undefined : readMessage(cause, depth + 1))
	);
}

/** Appends the messages of the validation issues, e.g. `Invalid PNR request: PNR cannot be empty`. */
function withIssues(message: string, issues: readonly unknown[]): string {
	const details = issues
		.map((issue) => readMessage(issue))
		.filter((detail): detail is string => detail !== undefined);
	return details.length > 0 ? `${message}: ${details.join("; ")}` : message;
}

/**
 * Returns a non-empty, human-readable message for any thrown value, ready to
 * show in the UI or to log. Never returns `[object Object]` or an empty string.
 *
 * - `ValidationError`: the message followed by the valibot issue messages
 * - `Error` / plain objects: `message`, or `error` for API error bodies
 * - Empty messages fall back to the error `cause`, then to `fallback`
 *
 * @example
 * ```ts
 * const { err } = await client.fetchPnr(pnr);
 * if (err) toast(getErrorMessage(err));
 * ```
 */
export function getErrorMessage(
	error: unknown,
	fallback: string = MESSAGES.UNEXPECTED_ERROR,
): string {
	const message = readMessage(error) ?? fallback;
	return error instanceof ValidationError
		? withIssues(message, error.issues)
		: message;
}

type ErrorClass = abstract new (...args: never[]) => Error;
type ErrorRule = readonly [ErrorClass, ErrorCode, string];

/** Ordered from the most specific class to the `PnrError` base class. */
const SDK_ERROR_RULES: readonly ErrorRule[] = [
	[ValidationError, "VALIDATION", "Validation error"],
	[UnauthorizedError, "UNAUTHORIZED", "Authentication failed"],
	[RequestLimitError, "RATE_LIMIT", "Rate limit reached"],
	[InvalidJsonError, "INVALID_JSON", "Invalid JSON"],
	[NoPnrProvidedError, "NO_PNR", "No PNR provided"],
	[UnprocessableEntryError, "UNPROCESSABLE", "Cannot process PNR"],
	[TimeoutError, "TIMEOUT", "Request timed out"],
	[AbortedError, "ABORTED", "Request aborted"],
	[NoFlightsError, "NO_FLIGHTS", "No flights found"],
	[NetworkError, "NETWORK", "Network error"],
	[PnrError, "API_ERROR", "API error"],
];

/** True for the native errors raised when a fetch is aborted or times out (e.g. `AbortSignal.timeout`). */
export function isNativeTimeout(error: unknown): error is Error {
	return error instanceof Error && NATIVE_TIMEOUT_ERROR_NAMES.has(error.name);
}

function classify(error: unknown): Pick<ErrorSummary, "code" | "title"> {
	const rule = SDK_ERROR_RULES.find(
		([ErrorClass]) => error instanceof ErrorClass,
	);
	if (rule) {
		const [, code, title] = rule;
		return { code, title };
	}
	if (isNativeTimeout(error)) {
		return { code: "TIMEOUT", title: "Request timed out" };
	}
	return error instanceof Error
		? { code: "UNEXPECTED", title: "Unexpected error" }
		: { code: "UNKNOWN", title: "Unknown error" };
}

/**
 * Summarizes any thrown value for display or logging.
 *
 * - `code`: stable, machine-readable identifier (map it to localized texts)
 * - `title`: short English title
 * - `message`: readable message, see {@link getErrorMessage}
 * - `status`: HTTP status, only when known
 * - `issues`: valibot issues, only for `ValidationError`
 *
 * @example
 * ```ts
 * const { err } = await client.fetchPnr(pnr);
 * if (err) {
 *   const { code, message } = getError(err);
 *   showDialog(t(`errors.${code}`), message);
 * }
 * ```
 */
export function getError(error: unknown): ErrorSummary {
	const { code, title } = classify(error);
	const status = error instanceof PnrError ? error.statusCode : undefined;
	const issues = error instanceof ValidationError ? error.issues : undefined;

	return {
		code,
		title,
		message: getErrorMessage(error),
		...(status !== undefined && { status }),
		...(issues && { issues }),
	};
}
