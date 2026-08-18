import type { Highlighter } from "@/highlighting/port.mjs";

import { prismAdapter } from "@/highlighting/adapters/prism-adapter.mjs";

/**
 *
 */
let activeHighlighter: Highlighter = prismAdapter;

/**
 * Returns the active highlighter (Prism by default).
 * @returns The currently registered Highlighter instance.
 */
export /**
        *
        */
const getHighlighter = (): Highlighter => activeHighlighter;

/**
 * Replaces the active highlighter. Affects <code-tab> instances that
 * highlight after this call; already-rendered tabs are not re-run.
 * @param highlighter - Engine implementation conforming to the Highlighter port.
 */
export /**
        *
        */
const setHighlighter = (highlighter: Highlighter): void => {
  activeHighlighter = highlighter;
};
