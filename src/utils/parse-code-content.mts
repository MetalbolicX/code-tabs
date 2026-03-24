/**
 * Removes common leading whitespace from every line (dedent).
 * Only non-empty/non-whitespace lines are considered when computing the minimum indent level,
 * so blank separator lines do not force the indent to zero.
 */
const dedentCode = (code: string): string => {
  const lines = code.split("\n");

  const minIndent = lines
    .filter(line => line.trim().length > 0)
    .reduce((min, line) => {
      const indent = line.match(/^(\s*)/)?.[1].length ?? 0;
      return Math.min(min, indent);
    }, Number.POSITIVE_INFINITY);

  if (!Number.isFinite(minIndent) || minIndent === 0) return code;

  return lines.map(line => line.slice(minIndent)).join("\n");
};

/**
 * Extracts the raw code string from a `<code-tab>` element.
 *
 * **Single canonical authoring pattern — always use a `<template>` child:**
 *
 * ```html
 * <code-tab data-label="TS" data-language="typescript">
 *   <template>
 *     const greet = (name: string) => `Hello, ${name}!`;
 *   </template>
 * </code-tab>
 * ```
 *
 * The browser stores `<template>` content in an inert `DocumentFragment` — no scripts
 * run, no HTML is rendered, and even raw markup (JSX, Vue SFC, Angular templates) is
 * preserved as literal text via `innerHTML`. This makes `<template>` safe and correct
 * for every language including HTML-like sources.
 *
 * The extracted string is then dedented (to remove HTML-nesting indent) and trimmed
 * before being HTML-encoded and passed to the syntax highlighter.
 *
 * @throws Never — returns an empty string if no `<template>` child is found.
 * @param element - The `<code-tab>` host element.
 * @returns The raw, dedented code string ready for HTML-encoding and syntax highlighting.
 */
export const extractCodeContent = (element: HTMLElement): string => {
  const templateEl = element.querySelector<HTMLTemplateElement>("template");
  if (!templateEl) return "";

  return dedentCode(templateEl.innerHTML).trim();
};
