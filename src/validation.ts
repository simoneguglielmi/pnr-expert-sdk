import * as v from "valibot";
import { ValidationError } from "./errors.js";

/**
 * Parses `input` with `schema` and returns the typed output.
 * Throws a {@link ValidationError} carrying the valibot issues on failure.
 */
export function parseOrThrow<const TSchema extends v.GenericSchema>(
	schema: TSchema,
	input: unknown,
	message: string,
): v.InferOutput<TSchema> {
	const result = v.safeParse(schema, input);
	if (!result.success) {
		throw new ValidationError(message, result.issues);
	}
	return result.output;
}
