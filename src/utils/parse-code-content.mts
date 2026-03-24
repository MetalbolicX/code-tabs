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
 * Strips a triple-backtick markdown fence wrapper from `content` if one is present.
 * The opening fence may carry an optional language hint (e.g. ` ```js `).
 * Returns the extracted inner code with trailing whitespace trimmed.
 * If no fence is detected the original `content` is returned unchanged.
 *
 * @example
 * stripMarkdownFence("```js\nconsole.log(1)\n```") // → "console.log(1)"
 */
const stripMarkdownFence = (content: string): string => {
  const match = content.match(/^```[^\n]*\n([\s\S]*?)```\s*$/);
  return match?.[1] !== undefined ? match[1].trimEnd() : content;
};

/**
 * Extracts the raw, display-ready code string from a `<code-tab>` element.
 *
 * Two authoring patterns are supported:
 *
 * **1. `<template>` wrapper — for HTML-containing code** (Vue SFC, Angular, plain HTML)
 * ```html
 * <code-tab data-label="Vue" data-language="vue">
 *   <template>
 *     <script setup>
 *       import { ref } from "vue";
 *       const count = ref(0);
 *     </script>
 *     <template>
 *       <button @click="count++">Count is: {{ count }}</button>
 *     </template>
 *   </template>
 * </code-tab>
 * ```
 * The browser parses `<template>` content into an inert document fragment — HTML tags are
 * never executed. `innerHTML` on the template element reconstructs the full markup string.
 *
 * **2. Plain text / markdown fence — for everything else** (JS, TS, Python, CSS…)
 * ```html
 * <code-tab data-label="JS" data-language="javascript">
 *   ```js
 *   function greet(name) {
 *     return `Hello, ${name}!`;
 *   }
 *   ```
 * </code-tab>
 * ```
 * The backtick fence markers are stripped automatically; the language hint on the opening
 * fence is ignored (the language comes from `data-language`).
 * Plain text without fences also works — indentation caused by HTML nesting is removed via
 * the dedent step.
 *
 * @param element - The `<code-tab>` element from which to extract code.
 * @returns The raw code string ready for HTML-encoding and syntax highlighting.
 */
export const extractCodeContent = (element: HTMLElement): string => {
  const templateEl = element.querySelector<HTMLTemplateElement>("template");

  if (templateEl) {
    // Dedent first so that HTML-source indentation is removed, then trim surrounding blanks.
    return dedentCode(templateEl.innerHTML).trim();
  }

  // For plain text: dedent to remove HTML-nesting indent, trim blank edges, then strip fences.
  const dedented = dedentCode(element.textContent ?? "").trim();
  return stripMarkdownFence(dedented);
};
