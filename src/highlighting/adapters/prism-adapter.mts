import PrismCore from "prismjs";

import type { Highlighter, GrammarRegistry } from "@/highlighting/port.mjs";

import { ensurePrismLanguage, registerPrismGrammar } from "@/utils/prism-language-loader.mjs";

/**
 * Theme URL for the Prism Tomorrow Night theme.
 */
const PRISM_THEME_URL = "https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/themes/prism-tomorrow.min.css";

/**
 * Minimal fallback CSS injected when the Prism theme CDN link fails.
 */
const PRISM_FALLBACK_CSS = String.raw`:root{--prism-comment:#6a9955;--prism-string:#ce9178;--prism-keyword:#569cd6}:host code[class*=language-],:host pre[class*=language-]{color:#d4d4d4}:host .token.comment{color:var(--prism-comment)}:host .token.string{color:var(--prism-string)}:host .token.keyword{color:var(--prism-keyword)}`;

/**
 * Prism.js implementation of the {@link Highlighter} port.
 * Absorbs all Prism-specific logic: grammar loading, tokenization, theme URL,
 * and fallback CSS injection.
 */
const prismAdapter: Highlighter & GrammarRegistry = {
  registerGrammar(language: string, loader: () => Promise<unknown>): void {
    registerPrismGrammar(language, loader);
  },
  createFallbackStyle() {
    const style = document.createElement("style");
    style.setAttribute("data-prism-fallback", "");
    style.textContent = PRISM_FALLBACK_CSS;
    return style;
  },

  async highlight(request) {
    try {
      const result = await ensurePrismLanguage(request.language);
      if (result === "loaded") {
        request.codeElement.className = `language-${request.language}`;
        (PrismCore as unknown as { highlightAllUnder: (node: Node) => void }).highlightAllUnder(request.root);
        return "highlighted";
      } else {
        request.codeElement.className = "language-none";
        (PrismCore as unknown as { highlightAllUnder: (node: Node) => void }).highlightAllUnder(request.root);
        return "unsupported";
      }
    } catch {
      return "unsupported";
    }
  },

  /**
   * Absolute URL of the Prism Tomorrow Night theme stylesheet.
   */
  themeUrl: PRISM_THEME_URL,
};

export { prismAdapter };
