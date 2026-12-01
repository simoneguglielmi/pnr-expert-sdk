import { afterEach, describe, expect, it } from "vitest";
import { getArrivalDayOffset } from "../src/index.js";
import { nhOvernightResponse } from "./mocks/pnr.js";

const flight = (departure: string, arrival: string) => ({
	departingFrom: { time: departure },
	arrivingAt: { time: arrival },
});

describe("getArrivalDayOffset", () => {
	const originalTz = process.env.TZ;

	afterEach(() => {
		process.env.TZ = originalTz;
	});

	it("returns 1 for NH 208 / NH 207, which land the next local day", () => {
		const offsets = nhOvernightResponse.data.flights.map(getArrivalDayOffset);

		expect(offsets).toEqual([1, 1]);
	});

	it("returns 0 when departure and arrival share the same local date", () => {
		const sameDay = flight(
			"2027-07-11T15:40:00.000+02:00",
			"2027-07-11T16:45:00.000+01:00",
		);

		expect(getArrivalDayOffset(sameDay)).toBe(0);
	});

	it("returns -1 when crossing the date line eastbound (AKL -> HNL)", () => {
		const backInTime = flight(
			"2027-06-11T00:30:00.000+12:00",
			"2027-06-10T11:15:00.000-10:00",
		);

		expect(getArrivalDayOffset(backInTime)).toBe(-1);
	});

	it("handles month and year boundaries", () => {
		expect(
			getArrivalDayOffset(
				flight("2027-02-28T23:00:00+01:00", "2027-03-01T06:00:00+01:00"),
			),
		).toBe(1);
		expect(
			getArrivalDayOffset(
				flight("2027-12-31T22:00:00-05:00", "2028-01-01T10:00:00+00:00"),
			),
		).toBe(1);
	});

	it.each(["UTC", "Europe/Rome", "Asia/Tokyo", "America/Los_Angeles"])(
		"does not depend on the host timezone (TZ=%s)",
		(tz) => {
			process.env.TZ = tz;

			const offsets = nhOvernightResponse.data.flights.map(getArrivalDayOffset);

			expect(offsets).toEqual([1, 1]);
		},
	);

	it("throws a TypeError when time is not an ISO 8601 datetime", () => {
		const invalid = flight("11:20", "2027-06-04T07:15:00.000+09:00");

		expect(() => getArrivalDayOffset(invalid)).toThrow(TypeError);
		expect(() => getArrivalDayOffset(invalid)).toThrow('"11:20"');
	});
});
