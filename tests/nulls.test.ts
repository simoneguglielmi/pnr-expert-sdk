import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { PnrClient } from "../src/client.js";
import { getError, NoFlightsError } from "../src/errors.js";
import { PnrResponseSchema } from "../src/schemas.js";
import { mockFetchJson } from "./mocks/http.js";
import { mockSuccessResponse, samplePnr } from "./mocks/pnr.js";

/** A copy of the mock API response, with `edit` applied to it. */
function apiResponse(edit: (body: Record<string, any>) => void) {
	const body = structuredClone(mockSuccessResponse) as Record<string, any>;
	edit(body);
	return body;
}

describe("null values from the API", () => {
	it("accepts null passenger details, as returned for a PNR with a name line", () => {
		// Shape returned by the real API for a PNR with a passenger name line.
		const body = apiResponse(({ data }) => {
			data.passengers = [
				{
					name: "ROSSI/MARIO MR",
					type: "ADT",
					dob: null,
					ticketNo: null,
					seatNumbers: null,
				},
			];
		});

		const { data } = v.parse(PnrResponseSchema, body);

		expect(data.passengers[0]).toEqual({
			name: "ROSSI/MARIO MR",
			type: "ADT",
			dob: null,
			ticketNo: null,
			seatNumbers: [],
		});
	});

	it("turns null flights and passengers lists into empty arrays", () => {
		const body = apiResponse(({ data }) => {
			data.flights = null;
			data.passengers = null;
		});

		const { data } = v.parse(PnrResponseSchema, body);

		expect(data).toEqual({ flights: [], passengers: [] });
	});

	it("accepts null descriptive flight and airport fields", () => {
		const body = apiResponse(({ data }) => {
			const [flight] = data.flights;
			for (const key of [
				"aircraftType",
				"distance",
				"flightDuration",
				"status",
				"operatedBy",
				"airlineLocator",
				"carbonEmissions",
				"paxNo",
				"bookingClass",
				"airlineLogo",
				"cabin",
			]) {
				flight[key] = null;
			}
			for (const key of [
				"id",
				"airportName",
				"cityName",
				"countryName",
				"latitude",
				"longitude",
				"type",
			]) {
				flight.departingFrom[key] = null;
				flight.arrivingAt[key] = null;
			}
			flight.arrivingAt.dayOffset = null;
		});

		const { data } = v.parse(PnrResponseSchema, body);
		const [flight] = data.flights;

		expect(flight.cabin).toBeNull();
		expect(flight.departingFrom.cityName).toBeNull();
		expect(flight.flightNumber).toBe(
			mockSuccessResponse.data.flights[0].flightNumber,
		);
	});

	it.each([
		["flightNumber", (f: Record<string, any>) => (f.flightNumber = null)],
		["iataCode", (f: Record<string, any>) => (f.iataCode = null)],
		["airlineName", (f: Record<string, any>) => (f.airlineName = null)],
		[
			"departure airportCode",
			(f: Record<string, any>) => (f.departingFrom.airportCode = null),
		],
		[
			"departure time",
			(f: Record<string, any>) => (f.departingFrom.time = null),
		],
		[
			"arrival timezone",
			(f: Record<string, any>) => (f.arrivingAt.timezone = null),
		],
	])(
		"still rejects a null %s, needed to show the flight",
		(_field, nullify) => {
			const body = apiResponse(({ data }) => nullify(data.flights[0]));

			expect(v.safeParse(PnrResponseSchema, body).success).toBe(false);
		},
	);

	it("still rejects a null passenger name", () => {
		const body = apiResponse(({ data }) => {
			data.passengers[0].name = null;
		});

		expect(v.safeParse(PnrResponseSchema, body).success).toBe(false);
	});
});

describe("keys missing from the API", () => {
	const FLIGHT_KEYS = [
		"aircraftType",
		"distance",
		"flightDuration",
		"status",
		"operatedBy",
		"techStop",
		"airlineLocator",
		"carbonEmissions",
		"paxNo",
		"bookingClass",
		"airlineLogo",
		"cabin",
		"transitTime",
	];
	const LOCATION_KEYS = [
		"id",
		"airportName",
		"cityName",
		"countryName",
		"latitude",
		"longitude",
		"type",
		"multi_terminal",
		"terminal",
	];
	const PASSENGER_KEYS = ["type", "dob", "ticketNo"];

	it("parses every missing descriptive field as null", () => {
		const body = apiResponse(({ data }) => {
			const [flight] = data.flights;
			const [passenger] = data.passengers;
			for (const key of FLIGHT_KEYS) delete flight[key];
			for (const key of LOCATION_KEYS) {
				delete flight.departingFrom[key];
				delete flight.arrivingAt[key];
			}
			delete flight.arrivingAt.dayOffset;
			for (const key of PASSENGER_KEYS) delete passenger[key];
		});

		const { data } = v.parse(PnrResponseSchema, body);
		const [flight] = data.flights;
		const [passenger] = data.passengers;

		for (const key of FLIGHT_KEYS) {
			expect(flight).toHaveProperty(key, null);
		}
		for (const key of LOCATION_KEYS) {
			expect(flight.departingFrom).toHaveProperty(key, null);
			expect(flight.arrivingAt).toHaveProperty(key, null);
		}
		expect(flight.arrivingAt.dayOffset).toBeNull();
		for (const key of PASSENGER_KEYS) {
			expect(passenger).toHaveProperty(key, null);
		}
	});

	it("parses missing keys of nested descriptive objects as null", () => {
		const body = apiResponse(({ data }) => {
			const [flight] = data.flights;
			flight.aircraftType = {};
			flight.operatedBy = {};
		});

		const { data } = v.parse(PnrResponseSchema, body);
		const [flight] = data.flights;

		expect(flight.aircraftType).toEqual({ name: null, code: null });
		expect(flight.operatedBy).toEqual({
			airlineName: null,
			iataCode: null,
			flightNo: null,
		});
	});

	it("still rejects a missing flight number, needed to show the flight", () => {
		const body = apiResponse(({ data }) => {
			delete data.flights[0].flightNumber;
		});

		expect(v.safeParse(PnrResponseSchema, body).success).toBe(false);
	});
});

describe("PNR without flights", () => {
	it("returns NoFlightsError when the API recognizes no flight", async () => {
		// Shape returned by the real API for text it cannot read, e.g. both
		// segments on a single line: 200, success "Authorized", nothing parsed.
		mockFetchJson({
			success: "Authorized",
			data: { flights: [], passengers: [] },
			remaining: 100,
		});
		const client = new PnrClient({ token: "test-token" });

		const { err, data } = await client.fetchPnr(samplePnr);

		expect(data).toBeUndefined();
		expect(err).toBeInstanceOf(NoFlightsError);
		expect(getError(err)).toMatchObject({
			code: "NO_FLIGHTS",
			title: "No flights found",
			message: "No flights found in the PNR",
		});
	});

	it("returns NoFlightsError when the API sends flights as null", async () => {
		mockFetchJson({
			success: "Authorized",
			data: { flights: null, passengers: null },
			remaining: 100,
		});
		const client = new PnrClient({ token: "test-token" });

		expect((await client.fetchPnr(samplePnr)).err).toBeInstanceOf(
			NoFlightsError,
		);
	});
});
