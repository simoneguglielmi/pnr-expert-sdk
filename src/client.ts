import * as v from "valibot";
import {
	InvalidJsonError,
	NetworkError,
	NoPnrProvidedError,
	PnrError,
	RequestLimitError,
	TimeoutError,
	UnauthorizedError,
	UnprocessableEntryError,
	ValidationError,
} from "./errors.js";
import { type Result, tryCatch } from "./result.js";
import {
	PnrErrorResponseSchema,
	PnrRequestSchema,
	PnrResponseSchema,
} from "./schemas.js";
import type { PnrClientOptions, PnrResponse } from "./types.js";

const DEFAULT_BASE_URL = "https://www.pnrexpert.com";
const DEFAULT_TIMEOUT = 30000;

/**
 * PNR Expert API Client
 *
 * @example
 * ```ts
 * const client = new PnrClient({ token: 'your-api-token' });
 * const { err, data } = await client.fetchPnr('RP/LON1A2345...');
 * if (err) return console.error(getErrorMessage(err));
 * console.log(data.data.flights);
 * ```
 */
export class PnrClient {
	private readonly token: string;
	private readonly baseUrl: string;
	private readonly timeout: number;

	constructor(options: PnrClientOptions) {
		if (!options.token) {
			throw new Error("Token is required");
		}
		this.token = options.token;
		this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
		this.timeout = options.timeout ?? DEFAULT_TIMEOUT;
	}

	/**
	 * Fetches and parses a PNR string. Never throws: returns `{ data }` on
	 * success or `{ err }` with a typed {@link PnrError} subclass on failure.
	 * `err` and `data` are mutually exclusive, so checking `err` narrows `data`.
	 *
	 * Possible `err` types: `ValidationError` (invalid PNR or API response),
	 * `UnauthorizedError`, `RequestLimitError`, `InvalidJsonError`,
	 * `NoPnrProvidedError`, `UnprocessableEntryError`, `TimeoutError`,
	 * `NetworkError`, or `PnrError` for other HTTP statuses.
	 *
	 * @param pnr - The raw PNR string to parse
	 *
	 * @example
	 * ```ts
	 * const { err, data } = await client.fetchPnr(pnr);
	 * if (err instanceof RequestLimitError) return showQuotaBanner();
	 * if (err) return showError(getErrorMessage(err));
	 * render(data.data.flights); // data: PnrResponse
	 * ```
	 */
	fetchPnr(pnr: string): Promise<Result<PnrResponse, PnrError>> {
		// requestPnr converts every failure into a PnrError subclass.
		return tryCatch<PnrResponse, PnrError>(() => this.requestPnr(pnr));
	}

	/** Performs the request; throws a {@link PnrError} subclass on failure. */
	private async requestPnr(pnr: string): Promise<PnrResponse> {
		// Validate request
		const parseResult = v.safeParse(PnrRequestSchema, { pnr });
		if (!parseResult.success) {
			throw new ValidationError("Invalid PNR request", parseResult.issues);
		}

		const url = this.buildUrl("/api/v1/pnr");
		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), this.timeout);

		try {
			const response = await fetch(url, {
				method: "POST",
				headers: this.buildHeaders(),
				body: JSON.stringify({ pnr }),
				signal: controller.signal,
			});

			clearTimeout(timeoutId);

			const data = await response.json();

			if (!response.ok) {
				this.handleErrorResponse(response.status, data);
			}

			// Validate success response
			const responseResult = v.safeParse(PnrResponseSchema, data);
			if (!responseResult.success) {
				throw new ValidationError(
					"Invalid API response format",
					responseResult.issues,
				);
			}

			return {
				...responseResult.output,
				success: normalizeSuccess(responseResult.output.success),
			};
		} catch (error) {
			clearTimeout(timeoutId);

			if (error instanceof PnrError) {
				throw error;
			}

			if (error instanceof Error) {
				if (error.name === "AbortError") {
					throw new TimeoutError();
				}
				throw new NetworkError(error.message);
			}

			throw new NetworkError("Unknown error occurred");
		}
	}

	private handleErrorResponse(status: number, data: unknown): never {
		const errorResult = v.safeParse(PnrErrorResponseSchema, data);
		const errorMessage = errorResult.success
			? errorResult.output.error
			: "Unknown error";

		if (status === 401) {
			if (errorMessage.includes("Request Limit")) {
				throw new RequestLimitError(errorMessage);
			}
			throw new UnauthorizedError(errorMessage);
		}

		if (status === 400) {
			throw new InvalidJsonError(errorMessage);
		}

		if (status === 422) {
			if (errorMessage.includes("No PNR")) {
				throw new NoPnrProvidedError(errorMessage);
			}
			throw new UnprocessableEntryError(errorMessage);
		}

		throw new PnrError(errorMessage, status);
	}

	private buildUrl(path: string): string {
		return `${this.baseUrl}${path}`;
	}

	private buildHeaders(): Headers {
		const headers = new Headers();
		headers.append("Content-Type", "application/json");
		headers.append("Authorization", `Bearer ${this.token}`);
		return headers;
	}
}

function normalizeSuccess(value: string): boolean {
	const normalized = value.trim().toLowerCase();
	return normalized === "true" || normalized === "authorized";
}
