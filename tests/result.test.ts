import { describe, expect, expectTypeOf, it } from "vitest";
import { type Result, tryCatch } from "../src/index.js";

describe("tryCatch", () => {
	it("returns { data } when the promise resolves", async () => {
		const result = await tryCatch(Promise.resolve(42));

		expect(result).toEqual({ data: 42 });
		expect("err" in result).toBe(false);
	});

	it("returns { err } when the promise rejects", async () => {
		const error = new RangeError("boom");

		const result = await tryCatch(Promise.reject(error));

		expect(result).toEqual({ err: error });
		expect("data" in result).toBe(false);
	});

	it("accepts a function and captures synchronous throws", async () => {
		const result = await tryCatch(() => {
			throw new TypeError("sync boom");
		});

		expect(result.err).toBeInstanceOf(TypeError);
		expect(result.err?.message).toBe("sync boom");
	});

	it("accepts a function returning a promise", async () => {
		const result = await tryCatch(async () => "ok");

		expect(result).toEqual({ data: "ok" });
	});

	it("wraps non-Error throws in an Error, keeping the original as cause", async () => {
		const result = await tryCatch(Promise.reject("plain string"));

		expect(result.err).toBeInstanceOf(Error);
		expect(result.err?.message).toBe("plain string");
		expect(result.err?.cause).toBe("plain string");
	});

	it("uses a readable message for thrown plain objects", async () => {
		const result = await tryCatch(Promise.reject({ error: "Request Limit Reached" }));

		expect(result.err?.message).toBe("Request Limit Reached");
		expect(result.err?.cause).toEqual({ error: "Request Limit Reached" });
	});

	it("narrows data and err as mutually exclusive", async () => {
		const { err, data } = await tryCatch(Promise.resolve(42));

		if (err) {
			expectTypeOf(err).toEqualTypeOf<Error>();
			expectTypeOf(data).toEqualTypeOf<undefined>();
			return;
		}
		expectTypeOf(data).toEqualTypeOf<number>();
		expect(data).toBe(42);
	});

	it("rejects objects carrying both err and data at compile time", () => {
		// @ts-expect-error err and data are mutually exclusive
		const invalid: Result<number> = { data: 1, err: new Error("x") };

		expect(invalid).toBeDefined();
	});
});
