# PNR Expert SDK

A TypeScript SDK for the [PNR Expert API](https://www.pnrexpert.com/guides/pnr/conversion-api-docs) - the most comprehensive PNR conversion API on the market. Transform raw PNRs from all major GDS (Amadeus, Sabre, Galileo, Travelport and more) into structured JSON.

## Features

- **Low dependencies** - Uses only native `fetch` and [valibot](https://valibot.dev) for validation
- **Fully typed** - Complete TypeScript support with inferred types
- **Runtime validation** - Request and response validation using valibot schemas
- **Type-safe errors** - Specific error classes for each API error type
- **Configurable timeout** - Built-in request timeout (via `AbortSignal.timeout`), covering both the request and the response body
- **Forgiving input** - Pasted PNRs are cleaned up before sending (`normalizePnr`): one segment per line, real line breaks, plain spaces
- **Cancellable requests** - Pass an `AbortSignal` to `fetchPnr`; a cancelled request returns an `AbortedError`, never a timeout
- **ESM ready** - Modern ES modules

## Installation

```bash
npm install pnr-expert-sdk
# or
yarn add pnr-expert-sdk
# or
pnpm add pnr-expert-sdk
```

## Quick Start

```typescript
import { PnrClient, getErrorMessage } from 'pnr-expert-sdk';

const client = new PnrClient({ token: 'your-api-token' });

const pnr = `RP/LON1A2345/LON1A2345            OM/SU  30MAR25/1430Z   9XZABC
  1.SMITH/JOHNMR   2.BROWN/ANNAMS
  3  BA 282 J 16SEP *LAXLHR SS1  340P 1005A 16SEP  E  BA/9XZABC`;

// fetchPnr never throws: it returns either { data } or { err }
const { err, data } = await client.fetchPnr(pnr);

if (err) {
  console.error(getErrorMessage(err));
} else {
  console.log(data.data.flights); // Flight details
  console.log(data.data.passengers); // Passenger information
  console.log(data.remaining); // Remaining API quota
}
```

## Configuration

```typescript
import { PnrClient } from 'pnr-expert-sdk';

const client = new PnrClient({
  // Required: Your API token
  token: 'your-api-token',

  // Optional: Custom base URL (defaults to https://www.pnrexpert.com)
  baseUrl: 'https://www.pnrexpert.com',

  // Optional: Request timeout in ms (defaults to 30000)
  timeout: 30000,
});
```

## Response Structure

On success, `fetchPnr` returns `{ data }`, where `data` is a `PnrResponse` with the following structure:

```typescript
interface PnrResponse {
  success: boolean; // Normalized from API string (e.g., 'true', 'Authorized')
  data: {
    flights: Flight[];
    passengers: Passenger[];
  };
  remaining: number; // Remaining API quota
}
```

### Missing data (`null`)

The API sends `null` for data a PNR does not contain, e.g. no ticket number
before ticketing or no seat assigned. The SDK accepts it instead of failing:

- lists (`flights`, `passengers`, `seatNumbers`) are always arrays, `[]` when empty
- descriptive fields are typed `T | null` (see the interfaces below)
- the fields needed to show a flight are always present: `flightNumber`,
  `iataCode`, `airlineName`, airport `airportCode`, `time` and `timezone`, and
  the passenger `name`. If the API omits one of them, `fetchPnr` returns a
  `ValidationError`

### Flight Object

Each flight contains comprehensive information:

```typescript
interface Flight {
  departingFrom: Location; // Departure airport details
  arrivingAt: ArrivalLocation; // Arrival airport details
  aircraftType: AircraftType | null; // Aircraft model and code
  distance: Distance | null; // Distance in miles and km
  flightDuration: FlightDuration | null;
  status: Status | null; // Booking status (e.g., SS = Seat Sold)
  operatedBy: OperatedBy | null; // Codeshare information
  techStop: string | null;
  airlineLocator: string | null; // Airline booking reference
  carbonEmissions: number | null; // CO₂ emissions in metric tons
  paxNo: number | null; // Number of passengers
  bookingClass: string | null; // Booking class code (Y, J, F, etc.)
  flightNumber: string;
  airlineLogo: string | null; // URL to airline logo
  iataCode: string;
  airlineName: string;
  cabin: string | null; // Economy, Business, First
  transitTime: TransitTime | null; // Time between connecting flights
}

interface TransitTime {
  hours: number;
  minutes: number;
}
```

### Location Object

```typescript
interface Location {
  id: number | null;
  airportName: string | null;
  cityName: string | null;
  countryName: string | null;
  airportCode: string; // IATA code
  latitude: string | null;
  longitude: string | null;
  timezone: string; // IANA timezone (e.g., "America/Los_Angeles")
  type: string | null;
  multi_terminal: string | null;
  time: string; // ISO 8601 datetime in the airport's local time, with offset
  terminal: string | null; // Terminal information
}

interface ArrivalLocation extends Location {
  dayOffset: number | null; // As reported by the API — may be wrong, see getArrivalDayOffset
}
```

> **Dates and timezones.** `time` is already expressed in the airport's local
> time (e.g. `2027-06-04T07:15:00.000+09:00` for Tokyo). Display it as is, or
> format it with the airport's `timezone`: formatting with `new Date(time)` in
> the viewer's timezone shifts hours and dates. To decide whether a flight lands
> on a different day, use [`getArrivalDayOffset`](#getarrivaldayoffsetflight-number)
> instead of `arrivingAt.dayOffset`, which the API reports as `0` for some
> overnight Sabre segments.

### Passenger Object

```typescript
interface Passenger {
  name: string; // Format: LASTNAME/FIRSTNAMEMR
  type: string | null; // ADT (Adult), CHD (Child), INF (Infant)
  dob: string | null;
  ticketNo: string | null; // null until the ticket is issued
  seatNumbers: Seat[]; // [] when no seat is assigned
}

interface Seat {
  segment: string; // e.g., "LAXLHR"
  seat: string; // e.g., "12A"
}
```

## Requirements

- Node.js >= 18.17, or a modern browser (Chrome 116+, Firefox 124+, Safari
  17.4+): the SDK relies on the global `fetch`, `AbortSignal.timeout` and
  `AbortSignal.any`
- TypeScript >= 5.0 (recommended)

## Project Structure

```text
src/
├── index.ts            # Public exports
├── client.ts           # PnrClient: validate → send → map errors → validate response
├── config.ts           # SDK-wide constants (API defaults, error markers, messages)
├── http/
│   ├── transport.ts    # postJson: JSON POST with timeout and caller signal; only TimeoutError / AbortedError / NetworkError
│   └── http-error.ts   # toHttpError: non-2xx response → typed PnrError subclass
├── validation.ts       # parseOrThrow: valibot parse → ValidationError
├── schemas.ts          # valibot schemas (API `success` normalized to boolean)
├── types.ts            # Types inferred from the schemas
├── errors.ts           # Error classes, getErrorMessage, getError
├── result.ts           # Result type and tryCatch
└── dates.ts            # getArrivalDayOffset
```

## Testing

### Running Tests

```bash
# Run all tests
yarn test

# Run specific test file
yarn test tests/client.test.ts
```

### Integration Tests

Integration tests require a valid API key. Create a `.env` file in the project root:

```bash
cp .env.example .env
# Edit .env and add your API_KEY
API_KEY=your-api-key-here
```

Then run the integration tests:

```bash
yarn test tests/integration.test.ts
```

### Test Files

- `tests/client.test.ts` - Client functionality and error handling
- `tests/http/transport.test.ts` - `postJson`: request shape, body parsing, timeout and network errors
- `tests/http/http-error.test.ts` - HTTP status → error class mapping
- `tests/validation.test.ts` - `parseOrThrow` tests
- `tests/schemas.test.ts` - Schema validation tests
- `tests/errors.test.ts` - Error class tests
- `tests/dates.test.ts` - `getArrivalDayOffset` tests
- `tests/datetime.test.ts` - Date/time pass-through and timezone pitfalls
- `tests/result.test.ts` - `tryCatch` and `Result` narrowing tests
- `tests/integration.test.ts` - Real API integration tests

## Error Handling

`fetchPnr` never throws. It returns a `Result`: `{ data }` on success or
`{ err }` with a typed error class on failure. `err` and `data` are mutually
exclusive, so after checking `err` TypeScript knows `data` is a `PnrResponse`.

```typescript
import { PnrClient, RequestLimitError, getError } from 'pnr-expert-sdk';

const client = new PnrClient({ token: 'your-token' });

const { err, data } = await client.fetchPnr(pnr);

if (err instanceof RequestLimitError) {
  showQuotaBanner();
} else if (err) {
  const { code, title, message, status } = getError(err);
  console.error(`[${code}] ${title}: ${message}`, status);
} else {
  console.log('PNR parsed successfully:', data.data);
}
```

`getError` returns an `ErrorSummary`:

| Field     | Type        | Description                                                          |
| --------- | ----------- | -------------------------------------------------------------------- |
| `code`    | `ErrorCode` | Stable identifier, use it to map errors to localized texts           |
| `title`   | `string`    | Short English title (e.g. `"Rate limit reached"`)                    |
| `message` | `string`    | Readable message, never empty (see `getErrorMessage`)                |
| `status`  | `number?`   | HTTP status, only when known                                         |
| `issues`  | `unknown[]?`| valibot issues, only for `ValidationError`                           |

Codes: `VALIDATION`, `UNAUTHORIZED`, `RATE_LIMIT`, `INVALID_JSON`, `NO_PNR`,
`UNPROCESSABLE`, `TIMEOUT`, `ABORTED`, `NO_FLIGHTS`, `NETWORK`, `API_ERROR`,
`UNEXPECTED`, `UNKNOWN`.

> Upgrading from 0.1.x? `details` has been removed, see
> [Migrating from 0.1.x to 0.2.0](#migrating-from-01x-to-020).

For a single, human-readable string (toasts, logs) use `getErrorMessage`. It
never returns an empty string or `[object Object]`, appends valibot issue
messages for `ValidationError`, reads `error` from API error bodies and follows
`cause` when the message is empty:

```typescript
import { getErrorMessage } from "pnr-expert-sdk";

const { err, data } = await client.fetchPnr(pnr);
if (err) return toast(getErrorMessage(err)); // e.g. "Invalid PNR request: PNR cannot be empty"

getErrorMessage(unknownValue, "Please try again later"); // custom fallback
```

### Error Classes

| Error Class               | HTTP Status | Description                        |
| ------------------------- | ----------- | ---------------------------------- |
| `UnauthorizedError`       | 401 / 422   | Missing (401) or wrong/expired (422) Bearer token |
| `RequestLimitError`       | 401         | Monthly API quota exceeded         |
| `InvalidJsonError`        | 400         | Request body is not valid JSON     |
| `NoPnrProvidedError`      | 422         | PNR field is missing or empty      |
| `UnprocessableEntryError` | 422         | PNR cannot be parsed               |
| `ValidationError`         | -           | Request/response validation failed |
| `TimeoutError`            | -           | Request exceeded timeout           |
| `AbortedError`            | -           | Request cancelled by the caller    |
| `NoFlightsError`          | -           | API recognized no flight in the PNR |
| `NetworkError`            | -           | Network connectivity issue         |
| `PnrError`                | any         | Base class for all SDK errors      |

Non-JSON error bodies (e.g. an HTML 502 page from a proxy) keep their HTTP
status: they become a `PnrError` with `statusCode` set and the status text as
message, not a `NetworkError`. A non-JSON body on a 2xx response is reported
as a `ValidationError`.

## API Reference

### `PnrClient`

#### Constructor

```typescript
new PnrClient(options: PnrClientOptions)
```

| Option    | Type     | Required | Default                     | Description                         |
| --------- | -------- | -------- | --------------------------- | ----------------------------------- |
| `token`   | `string` | Yes      | -                           | Bearer token for API authentication |
| `baseUrl` | `string` | No       | `https://www.pnrexpert.com` | API base URL                        |
| `timeout` | `number` | No       | `30000`                     | Request timeout in milliseconds     |

#### Methods

##### `fetchPnr(pnr: string, options?: FetchPnrOptions): Promise<Result<PnrResponse, PnrError>>`

Fetches and parses a PNR string. **Never throws**: returns `{ data }` on success
or `{ err }` with a typed `PnrError` subclass on failure.

**Parameters:**

- `pnr` - The raw PNR string to parse
- `options.signal` - Optional `AbortSignal` to cancel the request (see
  [Cancelling requests](#cancelling-requests))
- `options.normalize` - Clean up the PNR with [`normalizePnr`](#normalizepnrinput-string)
  before sending it (default `true`); `false` sends it exactly as given

**Returns:** `Promise<Result<PnrResponse, PnrError>>`

```typescript
const { err, data } = await client.fetchPnr(pnr);

if (err instanceof RequestLimitError) return showQuotaBanner();
if (err) return showError(getErrorMessage(err));

render(data.data.flights); // data: PnrResponse
```

**Possible `err` types:**

- `ValidationError` - If the PNR string or the API response is invalid
- `UnauthorizedError` - If the token is invalid or missing
- `RequestLimitError` - If the API quota has been exceeded
- `InvalidJsonError` - If the request body is malformed
- `NoPnrProvidedError` - If no PNR is provided
- `UnprocessableEntryError` - If the PNR cannot be processed
- `TimeoutError` - If the request times out
- `AbortedError` - If `options.signal` is aborted
- `NoFlightsError` - If the API answers but recognizes no flight (e.g. the
  segments were pasted on a single line or with other text around them)
- `NetworkError` - If a network error occurs
- `PnrError` - For any other HTTP error status

#### Cancelling requests

Pass an `AbortSignal` to cancel a request that is no longer needed, e.g. when
the user submits another PNR or the component unmounts. The client `timeout`
still applies. A cancelled request returns an `AbortedError` (code `ABORTED`),
never a `TimeoutError`, so you can ignore it instead of showing an error.

```typescript
import { AbortedError, getErrorMessage } from "pnr-expert-sdk";

let controller: AbortController | undefined;

async function convert(pnr: string) {
  controller?.abort(); // drop the previous, now stale, request
  controller = new AbortController();

  const { err, data } = await client.fetchPnr(pnr, {
    signal: controller.signal,
  });

  if (err instanceof AbortedError) return; // superseded: nothing to show
  if (err) return showError(getErrorMessage(err));
  render(data.data.flights);
}
```

> Cancelling stops waiting for the response, it does not undo the request: if
> it already reached the API, it may still count against your quota.

### `normalizePnr(input: string): string`

Cleans up a PNR pasted by a user so that the API can read it. `fetchPnr`
applies it by default, so call it yourself only to preview what will be sent.

The API needs **each flight segment on its own line**: segments pasted on a
single line, or line breaks sent as literal `\n` text, are read as "no
flights" (`NoFlightsError`). `normalizePnr`:

- turns literal `\n` / `\r\n` sequences (double-escaped input) into line breaks
- turns `\r\n` and `\r` line endings into `\n`
- replaces no-break and other Unicode spaces with plain spaces, and removes
  zero-width characters
- moves segments pasted on one line, or inside other text, to their own line
- removes blank lines and trailing spaces, keeping indentation and letter case

A well-formed PNR is returned unchanged, and the function is idempotent.

```typescript
import { normalizePnr } from "pnr-expert-sdk";

const preview = normalizePnr(textarea.value); // what fetchPnr will send
```

> Without segment numbers, a segment's trailing day-of-week digit cannot be
> told apart from the next segment's number, so it moves to the next line. The
> API still reads every flight.

### `tryCatch(input): Promise<Result<T, E>>`

Wraps a promise, or a function returning a value or a promise, into a
`Result`. Non-`Error` throws are wrapped in an `Error` with the original value
as `cause`.

```typescript
import { tryCatch } from "pnr-expert-sdk";

const { err, data } = await tryCatch(() => getArrivalDayOffset(flight));
```

```typescript
type Result<T, E = Error> =
  | { data: T; err?: never }
  | { err: E; data?: never };
```

### `getArrivalDayOffset(flight): number`

Returns the number of calendar days between departure and arrival, each read in
the local time of its own airport. It does not depend on the host timezone.

```typescript
import { getArrivalDayOffset } from "pnr-expert-sdk";

for (const flight of result.data.flights) {
  const offset = getArrivalDayOffset(flight); // 1 = next day, -1 = previous day
  const showArrivalDate = offset !== 0;
}
```

**Throws:** `TypeError` - If a `time` value is not an ISO 8601 datetime

## Migrating from 0.1.x to 0.2.0

### Breaking changes

#### 1. `fetchPnr` returns a `Result` and no longer throws

`fetchPnr` now returns `{ data }` or `{ err }` instead of resolving with the
response and rejecting on errors. Code using `try/catch` or `.catch()` will
compile with errors (the response is now under `data`) and must be updated.

```typescript
// Before (0.1.x)
try {
  const result = await client.fetchPnr(pnr);
  render(result.data.flights);
} catch (error) {
  if (error instanceof RequestLimitError) return showQuotaBanner();
  showError(getError(error).title);
}

// After (0.2.0)
const { err, data } = await client.fetchPnr(pnr);
if (err instanceof RequestLimitError) return showQuotaBanner();
if (err) return showError(getErrorMessage(err));
render(data.data.flights);
```

| 0.1.x                                      | 0.2.0                                                  |
| ------------------------------------------ | ------------------------------------------------------ |
| `const result = await client.fetchPnr(p)`  | `const { err, data: result } = await client.fetchPnr(p)` |
| `catch (error) { ... }`                    | `if (err) { ... }`                                     |
| `.catch((e) => ...)`                       | `const { err } = await client.fetchPnr(p)`             |
| error classes and `instanceof` checks      | unchanged, now applied to `err`                        |

If you need the old throwing behavior in one place, rethrow explicitly:
`const { err, data } = await client.fetchPnr(pnr); if (err) throw err;`.

> The `PnrClient` constructor still throws when `token` is missing: that is a
> configuration error, not a request outcome.

#### 2. `getError(...).details` has been removed

The positional `details` array is replaced by named fields.

```typescript
// Before (0.1.x)
const { title, details } = getError(error);
const message = details[0];
const { status } = details.at(-1) as { status?: number };
console.error(title, ...details);

// After (0.2.0)
const { code, title, message, status, issues } = getError(error);
console.error(`[${code}] ${title}: ${message}`, status);
```

| 0.1.x                                  | 0.2.0     | Notes                                                                                          |
| -------------------------------------- | --------- | ---------------------------------------------------------------------------------------------- |
| `details[0]`                           | `message` | Never empty. For `ValidationError` it also lists the issue messages. Use `error.message` for the raw text |
| `details[1]` (`ValidationError` only)  | `issues`  | Present only for `ValidationError`                                                             |
| last element `{ status }`              | `status`  | Absent when unknown, instead of `{ status: undefined }`                                        |
| comparing `title` strings              | `code`    | Stable `ErrorCode`, e.g. to map errors to localized texts                                      |

#### 3. `ErrorConstructor` and `ErrorFormatter` types have been removed

They were exported but never used by the SDK. If your code imports them,
declare them locally:

```typescript
type ErrorConstructor<T extends Error = Error> = new (...args: unknown[]) => T;
type ErrorFormatter<T extends Error = Error> = (error: T) => [string, ...unknown[]];
```

#### 4. `time` must be an ISO 8601 timestamp

`departingFrom.time` and `arrivingAt.time` are now validated as ISO 8601
timestamps. A response with a different format makes `fetchPnr` return a
`ValidationError` as `err` (code `VALIDATION`) instead of unchecked data.

### Recommended changes (non-breaking)

- **Arrival date**: replace `flight.arrivingAt.dayOffset > 0` with
  `getArrivalDayOffset(flight) !== 0`. The API can report `dayOffset: 0` for
  overnight flights.
- **Displaying times**: show `time` as is, or format it with the airport's
  `timezone`. Do not format `new Date(time)` in the viewer's timezone.
- **Error messages**: use `getErrorMessage(err)` for a readable string and
  `getError(err).code` to map errors to localized texts.

## License

MIT

## Links

- [PNR Expert API Documentation](https://www.pnrexpert.com/guides/pnr/conversion-api-docs)
- [Get an API Key](https://www.pnrexpert.com/dashboard/api-signup)
