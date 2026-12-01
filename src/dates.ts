import type { Flight } from "./types.js";

const MS_PER_DAY = 86_400_000;
const LOCAL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T/;

/** Minimal flight shape needed to compare departure and arrival dates. */
export type FlightTimes = Readonly<{
	departingFrom: Pick<Flight["departingFrom"], "time">;
	arrivingAt: Pick<Flight["arrivingAt"], "time">;
}>;

/**
 * Converts the calendar date written in an ISO 8601 string into a day number,
 * ignoring the time and the UTC offset.
 *
 * @throws {TypeError} If the value does not start with `YYYY-MM-DDT`
 */
function toLocalDayNumber(iso: string): number {
	const match = LOCAL_DATE_PATTERN.exec(iso);
	if (!match) {
		throw new TypeError(`Expected an ISO 8601 datetime, received "${iso}"`);
	}
	const [, year, month, day] = match;
	return Date.UTC(Number(year), Number(month) - 1, Number(day)) / MS_PER_DAY;
}

/**
 * Returns the number of calendar days between departure and arrival, each
 * read in the local time of its own airport (e.g. `1` = lands the next day,
 * `-1` = lands the previous day after crossing the date line).
 *
 * The result does not depend on the host timezone. Prefer it over
 * `arrivingAt.dayOffset`, which the API can report incorrectly
 * (e.g. `0` for Sabre segments with an explicit arrival date).
 *
 * @example
 * ```ts
 * const showArrivalDate = getArrivalDayOffset(flight) !== 0;
 * ```
 *
 * @throws {TypeError} If a `time` value is not an ISO 8601 datetime
 */
export function getArrivalDayOffset({
	departingFrom,
	arrivingAt,
}: FlightTimes): number {
	return (
		toLocalDayNumber(arrivingAt.time) - toLocalDayNumber(departingFrom.time)
	);
}
