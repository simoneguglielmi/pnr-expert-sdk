import { afterEach, describe, expect, it, vi } from "vitest";
import { PnrClient } from "../src/client.js";
import { getArrivalDayOffset } from "../src/dates.js";
import { nhOvernightPnr, nhOvernightResponse } from "./mocks/pnr.js";

/**
 * Who is responsible for the dates/times shown in the UI?
 *
 * The SDK must hand back `time` exactly as the API sent it: an ISO string in
 * the airport's local time with its UTC offset. Any timezone shift seen in the
 * UI then comes from how the consumer parses/formats those strings.
 */

const TIMEZONES = ["UTC", "Europe/Rome", "Asia/Tokyo", "America/Los_Angeles"];
const originalTz = process.env.TZ;

function mockApi() {
	vi.spyOn(globalThis, "fetch").mockResolvedValue({
		ok: true,
		json: () => Promise.resolve(structuredClone(nhOvernightResponse)),
	} as Response);
}

/** Wall-clock date and time at the airport, read straight from the ISO string. */
function localParts(iso: string) {
	return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

describe("date/time handling", () => {
	afterEach(() => {
		process.env.TZ = originalTz;
	});

	describe("SDK (our responsibility)", () => {
		it.each(TIMEZONES)(
			"returns time strings byte-identical to the API when host TZ=%s",
			async (tz) => {
				process.env.TZ = tz;
				mockApi();

				const result = await new PnrClient({ token: "t" }).fetchPnr(
					nhOvernightPnr,
				);

				const apiFlights = nhOvernightResponse.data.flights;
				result.data.flights.forEach((flight, i) => {
					expect(flight.departingFrom.time).toBe(
						apiFlights[i].departingFrom.time,
					);
					expect(flight.arrivingAt.time).toBe(apiFlights[i].arrivingAt.time);
					expect(flight.departingFrom.timezone).toBe(
						apiFlights[i].departingFrom.timezone,
					);
					expect(flight.arrivingAt.timezone).toBe(
						apiFlights[i].arrivingAt.timezone,
					);
				});
			},
		);

		it("passes dayOffset through unchanged (API sends 0 for these flights)", async () => {
			mockApi();

			const result = await new PnrClient({ token: "t" }).fetchPnr(
				nhOvernightPnr,
			);

			expect(result.data.flights.map((f) => f.arrivingAt.dayOffset)).toEqual([
				0, 0,
			]);
		});

		it("exposes enough data to show the expected Data/Orari columns", async () => {
			mockApi();

			const [nh208, nh207] = (
				await new PnrClient({ token: "t" }).fetchPnr(nhOvernightPnr)
			).data.flights;

			expect(localParts(nh208.departingFrom.time)).toEqual({
				date: "2027-06-03",
				time: "11:20",
			});
			expect(localParts(nh208.arrivingAt.time)).toEqual({
				date: "2027-06-04",
				time: "07:15",
			});
			expect(localParts(nh207.departingFrom.time)).toEqual({
				date: "2027-06-14",
				time: "22:45",
			});
			expect(localParts(nh207.arrivingAt.time)).toEqual({
				date: "2027-06-15",
				time: "07:10",
			});
			expect(getArrivalDayOffset(nh208)).toBe(1);
			expect(getArrivalDayOffset(nh207)).toBe(1);
		});
	});

	describe("consumer pitfalls (not SDK bugs, documented for integrators)", () => {
		const [nh208, nh207] = nhOvernightResponse.data.flights;

		it("relying on dayOffset hides the arrival date for these flights", () => {
			// This is exactly the reported symptom: no "4 giu" / "15 giu" shown.
			expect(nh208.arrivingAt.dayOffset > 0).toBe(false);
			expect(nh207.arrivingAt.dayOffset > 0).toBe(false);
			// ...while the arrival date is actually the next day.
			expect(getArrivalDayOffset(nh208)).toBe(1);
			expect(getArrivalDayOffset(nh207)).toBe(1);
		});

		it("formatting via new Date() in the viewer TZ shifts times and dates", () => {
			const inRome = (iso: string) =>
				new Intl.DateTimeFormat("it-IT", {
					timeZone: "Europe/Rome",
					day: "numeric",
					month: "short",
					hour: "2-digit",
					minute: "2-digit",
				}).format(new Date(iso));

			// Tokyo departure 22:45 would render as 15:45 for an Italian user.
			expect(inRome(nh207.departingFrom.time)).toContain("15:45");
			// Tokyo arrival 07:15 on 4 Jun would render as 00:15 on 4 Jun.
			expect(inRome(nh208.arrivingAt.time)).toContain("00:15");
		});

		it("formatting in the airport timezone gives the expected values", () => {
			const atAirport = (iso: string, timeZone: string) =>
				new Intl.DateTimeFormat("it-IT", {
					timeZone,
					hour: "2-digit",
					minute: "2-digit",
				}).format(new Date(iso));

			expect(
				atAirport(nh207.departingFrom.time, nh207.departingFrom.timezone),
			).toBe("22:45");
			expect(atAirport(nh208.arrivingAt.time, nh208.arrivingAt.timezone)).toBe(
				"07:15",
			);
		});
	});
});
