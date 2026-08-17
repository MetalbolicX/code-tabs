import type { Highlighter } from "@/highlighting/port.mjs";

import { prismAdapter } from "@/highlighting/adapters/prism-adapter.mjs";

const activeHighlighter: Highlighter = prismAdapter;

/**
 * Returns the active highlighter (Prism by default).
 * @returns The currently registered Highlighter instance.
 */
export const getHighlighter = (): Highlighter => activeHighlighter;
