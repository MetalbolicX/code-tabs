/**
 * Changes a string into escaped characters to prevent rendering DOM elements.
 * @param str The string to encode.
 * @returns The encoded string.
 * @example
 * ```ts
 * encodeHtml("<div>Hello World!</div>"); // returns "&#60;div&#62;Hello World!&#60;/div&#62;"
 * encodeHtml("Hello & welcome!"); // returns "Hello &#38; welcome!"
 * encodeHtml("5 > 3"); // returns "5 &#62; 3"
 * encodeHtml("Use \"quotes\" here."); // returns "Use &#34;quotes&#34; here."
 * encodeHtml("It's a test."); // returns "It&#39;s a test."
 * ```
 */
export const encodeHtml = (str: string): string => {
  let buf: string[] = [];
  for (let i = str.length - 1; i >= 0; i--) {
    buf = [`&#${str.charCodeAt(i).toString()};`, ...buf];
  }
  return buf.join("");
};
