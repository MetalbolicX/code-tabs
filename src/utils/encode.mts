
/**
 * Encodes a string by replacing each UTF-16 code unit with a decimal HTML numeric entity (e.g. "A" -> "&#65;").
 *
 * @remarks
 * - Converts each character using charCodeAt and formats it as "&#<code>;".
 * - Because charCodeAt returns UTF-16 code units, characters outside the Basic Multilingual Plane (e.g. many emoji)
 *   will be encoded as separate entities for their surrogate halves rather than a single code-point entity.
 * - The current implementation prepends to an array on each iteration (using the spread operator), which is
 *   inefficient for long strings; consider pushing and reversing or building the result with a string builder for better performance.
 *
 * @param text - The input string to encode.
 * @returns The input string with each UTF-16 code unit replaced by its decimal HTML numeric entity (e.g. "abc" -> "&#97;&#98;&#99;").
 *
 * @example
 * ```ts
 * encodeHtml("ABC"); // "&#65;&#66;&#67;"
 * encodeHtml("✓");   // "&#10003;"
 * ```
 */
export /**
        *
        */
const encodeHtml = (text: string): string => {
  /**
   *
   */
  let buf: string[] = [];
  for (/**
        *
        */
  let i = text.length - 1; i >= 0; i--) {
    buf = [`&#${text.charCodeAt(i).toString()};`, ...buf];
  }
  return buf.join("");
};
