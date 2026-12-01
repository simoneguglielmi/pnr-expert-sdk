import { getErrorMessage } from "./errors.js";

/** Successful outcome: `data` is set and `err` can never be present. */
export type Success<T> = { readonly data: T; readonly err?: never };

/** Failed outcome: `err` is set and `data` can never be present. */
export type Failure<E> = { readonly err: E; readonly data?: never };

/**
 * Outcome of an operation that may fail. `err` and `data` are mutually
 * exclusive, so checking `err` narrows `data` to `T`.
 *
 * @example
 * ```ts
 * const { err, data } = await tryCatch(fetchSomething());
 * if (err) return handle(err);
 * use(data); // data: T
 * ```
 */
export type Result<T, E = Error> = Success<T> | Failure<E>;

/** Normalizes any thrown value into an `Error`, keeping the original as `cause`. */
function toError(value: unknown): Error {
	return value instanceof Error
		? value
		: new Error(getErrorMessage(value), { cause: value });
}

/**
 * Runs a promise (or a function returning a value or a promise) and returns a
 * {@link Result} instead of throwing. Synchronous throws inside the function
 * are captured too. Non-`Error` throws are wrapped in an `Error`.
 *
 * The `E` type parameter narrows the error type; it is not checked at runtime,
 * so only use a specific `E` when the operation guarantees what it throws.
 */
export async function tryCatch<T, E = Error>(
	input: Promise<T> | (() => T | Promise<T>),
): Promise<Result<T, E>> {
	try {
		const data = await (typeof input === "function" ? input() : input);
		return { data };
	} catch (error) {
		return { err: toError(error) as E };
	}
}
