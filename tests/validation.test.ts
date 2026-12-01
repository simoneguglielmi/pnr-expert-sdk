import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { ValidationError } from "../src/errors.js";
import { parseOrThrow } from "../src/validation.js";

const Schema = v.object({
	name: v.pipe(v.string(), v.trim(), v.minLength(1, "Name is required")),
});

describe("parseOrThrow", () => {
	it("returns the parsed output, transforms included", () => {
		expect(parseOrThrow(Schema, { name: "  Ada  " }, "Invalid")).toEqual({
			name: "Ada",
		});
	});

	it("throws a ValidationError with the message and the valibot issues", () => {
		const error = (() => {
			try {
				parseOrThrow(Schema, { name: " " }, "Invalid input");
			} catch (e) {
				return e;
			}
		})();

		expect(error).toBeInstanceOf(ValidationError);
		expect((error as ValidationError).message).toBe("Invalid input");
		expect((error as ValidationError).issues).toEqual([
			expect.objectContaining({ message: "Name is required" }),
		]);
	});
});
