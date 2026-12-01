/** Literal escape sequences left by double-escaped input (`\n` sent as text). */
const ESCAPED_LINE_BREAK = /\\r\\n|\\n|\\r/g;

/** Windows (`\r\n`) and old Mac (`\r`) line endings. */
const LINE_BREAK = /\r\n?/g;

/** Zero-width characters and byte order marks, invisible when pasted. */
const INVISIBLE_CHAR = /[\u200b-\u200d\u2060\ufeff]/g;

/** Tabs, no-break spaces and the other Unicode spaces. */
const SPACE_CHAR = /[\t\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g;

/**
 * Whitespace before a flight segment that does not start its line.
 *
 * A segment start is: an optional segment number (1-2 digits) followed by a
 * dot or a space, a 2-character airline code with at least one letter, a
 * flight number (1-4 digits), a booking class letter and a `DDMMM` date.
 *
 * - The lookbehinds skip the whitespace right after a segment number, so a
 *   segment is never split from its own number.
 * - Requiring a letter in the airline code, and a dot or a space after the
 *   segment number, keeps departure/arrival times followed by a date (as in
 *   Amadeus segment lines) from looking like a new segment.
 */
const INLINE_SEGMENT_START =
	/(?<=\S)(?<!(?:^|\s)\d{1,2}\.?)\s+(?=(?:\d{1,2}(?:\.\s*|\s+))?(?:[A-Z]{2}|[A-Z]\d|\d[A-Z])\s?\d{1,4}\s?[A-Z]\s+\d{2}[A-Z]{3}\b)/g;

/** Puts every flight segment of the line on its own line. */
function splitSegments(line: string): string[] {
	return line.replace(INLINE_SEGMENT_START, "\n").split("\n");
}

/**
 * Cleans up a PNR pasted by a user so that the API can read it. The API needs
 * each flight segment on its own line: segments on a single line, or line
 * breaks sent as literal `\n` text, are parsed as "no flights".
 *
 * - literal `\n` / `\r\n` sequences become line breaks
 * - `\r\n` and `\r` line endings become `\n`
 * - no-break and other Unicode spaces become plain spaces; zero-width
 *   characters are removed
 * - segments pasted on one line, or inside other text, go on their own line
 * - blank lines and trailing spaces are removed; indentation and letter case
 *   are kept
 *
 * A well-formed PNR is returned unchanged, and the function is idempotent.
 * `fetchPnr` applies it by default (see `FetchPnrOptions.normalize`).
 *
 * @example
 * ```ts
 * // Two segments pasted on one line come back on two lines.
 * const pnr = normalizePnr(textareaValue);
 * ```
 */
export function normalizePnr(input: string): string {
	return input
		.replace(ESCAPED_LINE_BREAK, "\n")
		.replace(LINE_BREAK, "\n")
		.replace(INVISIBLE_CHAR, "")
		.replace(SPACE_CHAR, " ")
		.split("\n")
		.flatMap(splitSegments)
		.map((line) => line.trimEnd())
		.filter((line) => line.trim() !== "")
		.join("\n");
}
