import type * as v from "valibot";
import type {
	AircraftTypeSchema,
	AirportSchema,
	ArrivalLocationSchema,
	DistanceSchema,
	FlightDurationSchema,
	FlightSchema,
	LocationSchema,
	OperatedBySchema,
	PassengerSchema,
	PnrErrorResponseSchema,
	PnrRequestSchema,
	PnrResponseSchema,
	SeatSchema,
	StatusSchema,
	TransitTimeSchema,
} from "./schemas.js";

export type PnrRequest = v.InferOutput<typeof PnrRequestSchema>;
/** Raw API response, before parsing (e.g. `success` is a string). */
export type PnrApiResponse = v.InferInput<typeof PnrResponseSchema>;
/** Parsed response returned by `fetchPnr` (e.g. `success` is a boolean). */
export type PnrResponse = v.InferOutput<typeof PnrResponseSchema>;
export type PnrErrorResponse = v.InferOutput<typeof PnrErrorResponseSchema>;

export type Airport = v.InferOutput<typeof AirportSchema>;
export type Location = v.InferOutput<typeof LocationSchema>;
export type ArrivalLocation = v.InferOutput<typeof ArrivalLocationSchema>;
export type AircraftType = v.InferOutput<typeof AircraftTypeSchema>;
export type Distance = v.InferOutput<typeof DistanceSchema>;
export type FlightDuration = v.InferOutput<typeof FlightDurationSchema>;
export type TransitTime = v.InferOutput<typeof TransitTimeSchema>;
export type Status = v.InferOutput<typeof StatusSchema>;
export type OperatedBy = v.InferOutput<typeof OperatedBySchema>;
export type Flight = v.InferOutput<typeof FlightSchema>;
export type Seat = v.InferOutput<typeof SeatSchema>;
export type Passenger = v.InferOutput<typeof PassengerSchema>;

export interface PnrClientOptions {
	/**
	 * Bearer token for API authentication
	 */
	token: string;
	/**
	 * Base URL for the API (defaults to https://www.pnrexpert.com)
	 */
	baseUrl?: string;
	/**
	 * Request timeout in milliseconds (defaults to 30000)
	 */
	timeout?: number;
}

/** Per-request options of `fetchPnr`. */
export interface FetchPnrOptions {
	/**
	 * Cancels the request when aborted: `fetchPnr` then returns an
	 * `AbortedError` as `err`. The client `timeout` still applies.
	 */
	signal?: AbortSignal;
	/**
	 * Cleans up the PNR with `normalizePnr` before sending it (default `true`):
	 * one segment per line, real line breaks, plain spaces. Set it to `false`
	 * to send the PNR exactly as given.
	 */
	normalize?: boolean;
}

/** Stable, machine-readable error identifiers returned by `getError`. */
export type ErrorCode =
	| "VALIDATION"
	| "UNAUTHORIZED"
	| "RATE_LIMIT"
	| "INVALID_JSON"
	| "NO_PNR"
	| "UNPROCESSABLE"
	| "TIMEOUT"
	| "ABORTED"
	| "NO_FLIGHTS"
	| "NETWORK"
	| "API_ERROR"
	| "UNEXPECTED"
	| "UNKNOWN";

export type ErrorSummary = {
	/** Stable identifier, e.g. to map errors to localized texts. */
	code: ErrorCode;
	/** Short English title, e.g. "Rate limit reached". */
	title: string;
	/** Readable message, never empty. */
	message: string;
	/** HTTP status, present only when known. */
	status?: number;
	/** Validation issues, present only for `ValidationError`. */
	issues?: unknown[];
};
