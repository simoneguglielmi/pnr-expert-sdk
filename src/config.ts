/**
 * SDK-wide constants: API defaults, protocol details and messages.
 *
 * This module has no imports, so every other module can depend on it
 * without creating import cycles.
 */

/** PNR Expert API defaults and endpoints. */
export const API = {
	BASE_URL: "https://www.pnrexpert.com",
	PNR_PATH: "/api/v1/pnr",
	TIMEOUT_MS: 30_000,
} as const;

/** Substrings of API error messages that tell apart errors sharing the same HTTP status. */
export const API_ERROR_MARKERS = {
	/** 401: quota exhausted rather than invalid token. */
	REQUEST_LIMIT: "Request Limit",
	/** 422: missing PNR rather than unparseable PNR. */
	NO_PNR: "No PNR",
} as const;

/**
 * `jsonwebtoken` error names the API reports in `errorMessage` when the token
 * is wrong, expired or not yet valid. It answers those with 422 PE398, not 401.
 */
export const API_TOKEN_ERROR_NAMES: readonly string[] = [
	"JsonWebTokenError",
	"TokenExpiredError",
	"NotBeforeError",
];

/** Values of the API `success` string that mean success, compared trimmed and lower-cased. */
export const API_SUCCESS_VALUES: ReadonlySet<string> = new Set([
	"true",
	"authorized",
]);

/** Native error names raised by aborted or timed-out fetch requests (e.g. `AbortSignal.timeout`). */
export const NATIVE_TIMEOUT_ERROR_NAMES: ReadonlySet<string> = new Set([
	"AbortError",
	"TimeoutError",
]);

/** Maximum depth followed along `error.cause` chains when reading a message. */
export const MAX_ERROR_CAUSE_DEPTH = 5;

/** Default messages of the SDK error classes, mirroring the PNR Expert API texts. */
export const ERROR_CLASS_MESSAGES = {
	UNAUTHORIZED: "Unauthorized PE433",
	REQUEST_LIMIT: "Request Limit Reached",
	INVALID_JSON:
		"Invalid JSON in request body. Make sure your PNR is inside quotes and uses \\n for newlines.",
	NO_PNR: "No PNR Provided",
	UNPROCESSABLE: "Unprocessable Entry PE398",
	TIMEOUT: "Request timed out",
	ABORTED: "Request aborted",
	NO_FLIGHTS: "No flights found in the PNR",
} as const;

/** Messages raised by the SDK itself and fallbacks for unreadable errors. */
export const MESSAGES = {
	TOKEN_REQUIRED: "Token is required",
	INVALID_REQUEST: "Invalid PNR request",
	INVALID_RESPONSE: "Invalid API response format",
	UNKNOWN_API_ERROR: "Unknown API error",
	UNKNOWN_NETWORK_ERROR: "Unknown network error",
	UNEXPECTED_ERROR: "Unexpected error",
} as const;
