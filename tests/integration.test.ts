import "dotenv/config";
import { beforeAll, describe, expect, it } from "vitest";
import { PnrClient } from "../src/client.js";
import { UnauthorizedError } from "../src/errors.js";
import type { PnrResponse } from "../src/types.js";

describe("PNR Expert SDK Integration Tests", () => {
	let apiKey: string | undefined;
	let client: PnrClient;
	const errorMessage =
		"API_KEY environment variable is required for integration tests. Please create a .env file with API_KEY=your-api-key";

	beforeAll(() => {
		// Check for API_KEY environment variable
		apiKey = process.env.API_KEY;

		if (!apiKey) {
			throw new Error(errorMessage);
		}

		// Initialize the client with the API key
		client = new PnrClient({ token: apiKey });
	});

	it("should fetch PNR and return valid response", async () => {
		const pnrString = `1 FR 8317 Y 11JUL 6 MXPSTN HK1 1540 1645 /DCFR /E
2 FR  330 Y 11JUL 6 STNGLA HK1 1935 2110 /DCFR /E
3 U2  411 Y 19JUL 7 GLASTN HK1 1555 1715 /DCU2 /E
4 FR 8719 Y 19JUL 7 STNMXP HK1 2015 2310 /DCFR /E`;

		const { err, data: response } = await client.fetchPnr(pnrString);

		expect(err).toBeUndefined();
		if (err) return;
		expect(response).toBeDefined();
		expect(typeof response.success).toBe("boolean");
		expect(response.data).toBeDefined();
		expect(response.remaining).toBeDefined();
		expect(Array.isArray(response.data.passengers)).toBe(true);
		expect(Array.isArray(response.data.flights)).toBe(true);
	}, 60000);

	it("should return UnauthorizedError for a wrong token", async () => {
		const wrongClient = new PnrClient({ token: "wrong-token" });

		const { err } = await wrongClient.fetchPnr(
			"1 FR 8317 Y 11JUL 6 MXPSTN HK1 1540 1645 /DCFR /E",
		);

		expect(err).toBeInstanceOf(UnauthorizedError);
	}, 60000);

	describe("overnight flights (NH 208 / NH 207, Sabre format)", () => {
		const pnr = `1 NH 208Q 03JUN 4 MXPHND SS1 1120 0715 04JUN 5 /DCNH /E
2 NH 207Q 14JUN 1 HNDMXP SS1 2245 0710 15JUN 2 /DCNH /E`;
		let flights: PnrResponse["data"]["flights"];

		beforeAll(async () => {
			const { err, data } = await client.fetchPnr(pnr);
			if (err) throw err;
			flights = data.data.flights;
		}, 60000);

		it("returns airport-local departure/arrival with the arrival date", () => {
			const local = (iso: string) => iso.slice(0, 16);
			expect(flights.map((f) => local(f.departingFrom.time))).toEqual([
				"2027-06-03T11:20",
				"2027-06-14T22:45",
			]);
			expect(flights.map((f) => local(f.arrivingAt.time))).toEqual([
				"2027-06-04T07:15",
				"2027-06-15T07:10",
			]);
		});

		// Upstream API bug: dayOffset is 0 although both flights land the next day.
		// When PNR Expert fixes it this test starts failing: drop `.fails` then.
		it.fails("dayOffset reflects the next-day arrival", () => {
			expect(flights.map((f) => f.arrivingAt.dayOffset)).toEqual([1, 1]);
		});
	});
});
