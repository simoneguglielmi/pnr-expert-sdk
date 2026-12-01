import { describe, expect, it } from "vitest";
import { PnrClient } from "../src/client.js";
import { normalizePnr } from "../src/normalize.js";
import { mockFetchJson } from "./mocks/http.js";
import { mockSuccessResponse, nhOvernightPnr, samplePnr } from "./mocks/pnr.js";

const NH208 = "1 NH 208Q 03JUN 4 MXPHND SS1 1120 0715 04JUN 5 /DCNH /E";
const NH207 = "2 NH 207Q 14JUN 1 HNDMXP SS1 2245 0710 15JUN 2 /DCNH /E";

describe("normalizePnr", () => {
	it.each([
		["Sabre", nhOvernightPnr],
		["Amadeus", samplePnr],
	])("leaves a well-formed %s PNR unchanged", (_gds, pnr) => {
		expect(normalizePnr(pnr)).toBe(pnr);
	});

	it("puts segments pasted on a single line on separate lines", () => {
		expect(normalizePnr(`${NH208} ${NH207}`)).toBe(nhOvernightPnr);
	});

	it("splits segments without a segment number", () => {
		const input = "NH 208Q 03JUN 4 MXPHND SS1 1120 0715 04JUN 5 NH 207Q 14JUN 1 HNDMXP SS1 2245 0710 15JUN 2";

		// Without segment numbers, the trailing day-of-week digit cannot be told
		// apart from a segment number and moves to the next line: the API still
		// reads both flights (checked against the real API).
		expect(normalizePnr(input)).toBe(
			"NH 208Q 03JUN 4 MXPHND SS1 1120 0715 04JUN\n5 NH 207Q 14JUN 1 HNDMXP SS1 2245 0710 15JUN 2",
		);
	});

	it("does not split an Amadeus segment at its departure/arrival times", () => {
		const segment = "3  BA 282 J 16SEP *LAXLHR SS1  340P 1005A 16SEP  E  BA/9XZABC";

		expect(normalizePnr(segment)).toBe(segment);
	});

	describe("segment variants (invented segments)", () => {
		it.each([
			[
				"padded flight numbers (Galileo)",
				" 1. ZZ  117 Y  15DEC AAABBB HK1 2. ZZ  118 Y  20DEC BBBAAA HK1",
				" 1. ZZ  117 Y  15DEC AAABBB HK1\n2. ZZ  118 Y  20DEC BBBAAA HK1",
			],
			[
				"padded flight numbers (Sabre)",
				"1 ZZ  16Y 10JUN 4 AAABBB HK1 /E 2 ZZ  17Y 12JUN 6 BBBAAA HK1 /E",
				"1 ZZ  16Y 10JUN 4 AAABBB HK1 /E\n2 ZZ  17Y 12JUN 6 BBBAAA HK1 /E",
			],
			[
				"operational suffix on the flight number",
				"1 ZZ 2490AY 05JUN 6 AAABBB HK1 2 ZZ 2491AY 07JUN 1 BBBAAA HK1",
				"1 ZZ 2490AY 05JUN 6 AAABBB HK1\n2 ZZ 2491AY 07JUN 1 BBBAAA HK1",
			],
			[
				"numbered ARNK segment",
				"1 ZZ 100Y 15JUN 1 AAABBB HK1 2 ARNK 3 ZZ 200Y 20JUN 6 CCCDDD HK1",
				"1 ZZ 100Y 15JUN 1 AAABBB HK1\n2 ARNK\n3 ZZ 200Y 20JUN 6 CCCDDD HK1",
			],
		])("splits %s", (_variant, input, expected) => {
			expect(normalizePnr(input)).toBe(expected);
		});

		it("does not split on ARNK inside free text", () => {
			const remark = "REMARK ARNK BETWEEN SEGMENTS";

			expect(normalizePnr(remark)).toBe(remark);
		});
	});

	it("moves segments out of surrounding text", () => {
		const input = `Incolla nel decodificatore PNR la riga Sabre ${NH208}.\nAggiungi la riga Sabre ${NH207}.`;

		expect(normalizePnr(input)).toBe(
			`Incolla nel decodificatore PNR la riga Sabre\n${NH208}.\nAggiungi la riga Sabre\n${NH207}.`,
		);
	});

	it("turns literal \\n sequences (double-escaped input) into line breaks", () => {
		expect(normalizePnr(`${NH208}\\n${NH207}`)).toBe(nhOvernightPnr);
		expect(normalizePnr(`${NH208}\\r\\n${NH207}`)).toBe(nhOvernightPnr);
	});

	it("normalizes CRLF and CR line endings", () => {
		expect(normalizePnr(`${NH208}\r\n${NH207}`)).toBe(nhOvernightPnr);
		expect(normalizePnr(`${NH208}\r${NH207}`)).toBe(nhOvernightPnr);
	});

	it("replaces non-breaking and other Unicode spaces, and drops invisible characters", () => {
		const input = `\ufeff${NH208.replaceAll(" ", "\u00a0")}\n${NH207.replace("NH", "N\u200bH")}`;

		expect(normalizePnr(input)).toBe(nhOvernightPnr);
	});

	it("drops blank lines and trailing spaces, keeping the indentation", () => {
		const input = `\n\n  ${NH208}   \n\n\t\n  ${NH207}\t\n\n`;

		expect(normalizePnr(input)).toBe(`  ${NH208}\n  ${NH207}`);
	});

	it("returns an empty string for blank input", () => {
		expect(normalizePnr(" \n\t\u00a0\r\n ")).toBe("");
	});

	it("is idempotent", () => {
		const messy = `Riga Sabre ${NH208}\\n${NH207} \r\n\n`;
		const once = normalizePnr(messy);

		expect(normalizePnr(once)).toBe(once);
	});
});

describe("PnrClient.fetchPnr normalization", () => {
	const sentPnr = (spy: ReturnType<typeof mockFetchJson>) =>
		JSON.parse(String(spy.mock.lastCall?.[1]?.body)).pnr;

	it("sends the normalized PNR by default", async () => {
		const fetchSpy = mockFetchJson(mockSuccessResponse);
		const client = new PnrClient({ token: "test-token" });

		await client.fetchPnr(`${NH208} ${NH207}`);

		expect(sentPnr(fetchSpy)).toBe(nhOvernightPnr);
	});

	it("sends the PNR as is with normalize: false", async () => {
		const fetchSpy = mockFetchJson(mockSuccessResponse);
		const client = new PnrClient({ token: "test-token" });

		await client.fetchPnr(`${NH208} ${NH207}`, { normalize: false });

		expect(sentPnr(fetchSpy)).toBe(`${NH208} ${NH207}`);
	});

	it("reports blank input as a ValidationError without calling the API", async () => {
		const fetchSpy = mockFetchJson(mockSuccessResponse);
		const client = new PnrClient({ token: "test-token" });

		const { err } = await client.fetchPnr(" \n \u00a0 ");

		expect(err?.name).toBe("ValidationError");
		expect(fetchSpy).not.toHaveBeenCalled();
	});
});
