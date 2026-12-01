import { API, MESSAGES } from "./config.js";
import { NoFlightsError, type PnrError } from "./errors.js";
import { toHttpError } from "./http/http-error.js";
import { postJson } from "./http/transport.js";
import { normalizePnr } from "./normalize.js";
import { type Result, tryCatch } from "./result.js";
import { PnrRequestSchema, PnrResponseSchema } from "./schemas.js";
import type {
	FetchPnrOptions,
	PnrClientOptions,
	PnrResponse,
} from "./types.js";
import { parseOrThrow } from "./validation.js";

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
	private readonly endpoint: string;
	private readonly headers: Readonly<Record<string, string>>;
	private readonly timeout: number;

	constructor({
		token,
		baseUrl = API.BASE_URL,
		timeout = API.TIMEOUT_MS,
	}: PnrClientOptions) {
		if (!token) {
			throw new Error(MESSAGES.TOKEN_REQUIRED);
		}
		this.endpoint = `${baseUrl}${API.PNR_PATH}`;
		this.headers = { Authorization: `Bearer ${token}` };
		this.timeout = timeout;
	}

	/**
	 * Fetches and parses a PNR string. Never throws: returns `{ data }` on
	 * success or `{ err }` with a typed {@link PnrError} subclass on failure.
	 * `err` and `data` are mutually exclusive, so checking `err` narrows `data`.
	 *
	 * Possible `err` types: `ValidationError` (invalid PNR or API response),
	 * `UnauthorizedError`, `RequestLimitError`, `InvalidJsonError`,
	 * `NoPnrProvidedError`, `UnprocessableEntryError`, `TimeoutError`,
	 * `AbortedError` (`options.signal` aborted), `NoFlightsError` (no flight
	 * recognized in the PNR), `NetworkError`, or `PnrError` for other HTTP
	 * statuses.
	 *
	 * @param pnr - The raw PNR string to parse
	 * @param options - Per-request options, e.g. an `AbortSignal` to cancel it
	 *
	 * @example
	 * ```ts
	 * const { err, data } = await client.fetchPnr(pnr);
	 * if (err instanceof RequestLimitError) return showQuotaBanner();
	 * if (err) return showError(getErrorMessage(err));
	 * render(data.data.flights); // data: PnrResponse
	 * ```
	 */
	fetchPnr(
		pnr: string,
		options: FetchPnrOptions = {},
	): Promise<Result<PnrResponse, PnrError>> {
		// Every step below throws only PnrError subclasses.
		return tryCatch<PnrResponse, PnrError>(() => this.requestPnr(pnr, options));
	}

	/** Normalize and validate the request → send it → map HTTP errors → validate the response. */
	private async requestPnr(
		pnr: string,
		{ signal, normalize = true }: FetchPnrOptions,
	): Promise<PnrResponse> {
		const request = parseOrThrow(
			PnrRequestSchema,
			{ pnr: normalize ? normalizePnr(pnr) : pnr },
			MESSAGES.INVALID_REQUEST,
		);
		const response = await postJson(this.endpoint, request, {
			headers: this.headers,
			timeout: this.timeout,
			signal,
		});
		if (!response.ok) throw toHttpError(response);
		const parsed = parseOrThrow(
			PnrResponseSchema,
			response.body,
			MESSAGES.INVALID_RESPONSE,
		);
		return ensureFlights(parsed);
	}
}

/**
 * The API answers 200 with no flights for text it cannot read (e.g. segments
 * on a single line): report it instead of returning an empty success.
 */
function ensureFlights(response: PnrResponse): PnrResponse {
	if (response.data.flights.length === 0) throw new NoFlightsError();
	return response;
}
