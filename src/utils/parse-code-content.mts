/**
 * Removes the common leading indentation from a multi-line string.
 * @description
 * The function computes the minimum leading whitespace (spaces/tabs) present
 * among all non-blank lines and removes that amount of indentation from every line.
 * Blank lines are ignored when determining the common indent.
 *
 * @param code - The input string potentially containing multiple lines.
 * @returns The input string with the common leading indentation removed. If there
 *          are no non-blank lines or the minimum indent is zero, the original string
 *          is returned unchanged.
 *
 * @example
 * // Returns "line1\n  line2\nline3"
 * dedentCode("    line1\n      line2\n    line3");
 *
 * @remarks
 * - Tabs and spaces are counted as-is; mixed indentation may produce unexpected results.
 * - Trailing whitespace and line breaks are preserved except for the removed leading indent.
 */
const dedentCode = (code: string): string => {
  /**
   *
   */
  const lines = code.split("\n");

  /**
   *
   */
  const minIndent = lines
    .filter(line => line.trim().length > 0)
    .reduce((min, line) => {
      /**
       *
       */
      const indent = (/^(\s*)/.exec(line))?.[1].length ?? 0;
      return Math.min(min, indent);
    }, Number.POSITIVE_INFINITY);

  if (!Number.isFinite(minIndent) || minIndent === 0) return code;

  return lines.map(line => line.slice(minIndent)).join("\n");
};


/**
 * Extracts and returns the dedented, trimmed HTML content of the first <template> child
 * of the provided element.
 *
 * Searches the given element for a <template> element. If one is found, its innerHTML
 * is passed to `dedentCode` and the result is trimmed before being returned. If no
 * <template> is present, an empty string is returned.
 *
 * @param element - The HTMLElement to search for a <template> element.
 * @returns The dedented and trimmed HTML content of the template, or an empty string if none is found.
 *
 * @remarks
 * - Uses innerHTML (preserves markup) rather than textContent.
 * - This function does not mutate the DOM.
 * @example
 * ```ts
 * // Given <div><template>  <p>Hello</p>  </template></div>
 * extractCodeContent(document.querySelector("div")!); // "<p>Hello</p>"
 * ```
 */
export /**
        *
        */
const extractCodeContent = (element: HTMLElement): string => {
  /**
   *
   */
  const templateEl = element.querySelector<HTMLTemplateElement>("template");
  if (!templateEl) return "";

  return dedentCode(templateEl.innerHTML).trim();
};
