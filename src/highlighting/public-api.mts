import type { GrammarRegistry } from "@/highlighting/port.mjs";

import { getHighlighter, setHighlighter } from "@/highlighting/registry.mjs";
import { setGrammarBaseUrl as loaderSetGrammarBaseUrl } from "@/utils/prism-language-loader.mjs";

/**
 * Registers a grammar loader with the active engine (when supported).
 * @param language - Grammar name, e.g. "elixir".
 * @param loader - Lazy import thunk; for CDN use a URL import, e.g.
 *   `() => import("https://cdn.jsdelivr.net/npm/prismjs@1.30.0/components/prism-elixir.min.js")`.
 */
export /**
         *
         */
const registerLanguage = (language: string, loader: () => Promise<unknown>): void => {
  /**
   *
   */
  const registry = getHighlighter() as Partial<GrammarRegistry>;
  if (registry.registerGrammar) {
    registry.registerGrammar(language, loader);
  } else {
    console.warn("[code-tabs] active highlighter does not support grammar registration.");
  }
};

/**
 * Configures runtime auto-fetch of non-bundled Prism grammars from a CDN.
 * @param url - Component base URL (e.g. "https://my-cdn.example.com/components/");
 *             pass null to disable auto-fetch for CSP-locked or fully offline environments.
 */
export /**
         *
         */
const setGrammarBaseUrl = (url: null | string): void => {
  loaderSetGrammarBaseUrl(url);
};

export { getHighlighter, setHighlighter };

/**
 * Global API surface for script-tag/UMD consumers who cannot use ES module imports.
 * Exposed as `window.codeTabs` after the library script executes.
 */
declare global {
  interface Window {
    codeTabs: {
      registerLanguage: typeof registerLanguage;
      setGrammarBaseUrl: typeof setGrammarBaseUrl;
      setHighlighter: typeof setHighlighter;
    };
  }
}
