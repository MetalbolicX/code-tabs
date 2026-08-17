import PrismCore from "prismjs";

import type { GrammarRegistry, Highlighter } from "@/highlighting/port.mjs";

import { ensurePrismLanguage, registerPrismGrammar } from "@/utils/prism-language-loader.mjs";

/**
 * Minimal structural type for a consumer-supplied global Prism instance.
 * Covers the surface area this adapter uses; avoids a hard dependency on
 * prismjs types in the browser global scope.
 */
interface PrismGlobal {
  highlightAllUnder: (node: Node) => void;
  languages: Record<string, unknown>;
}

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
const prismAdapter: GrammarRegistry & Highlighter = {
  createFallbackStyle() {
    /**
     *
     */
    const style = document.createElement("style");
    style.setAttribute("data-prism-fallback", "");
    style.textContent = PRISM_FALLBACK_CSS;
    return style;
  },
  async highlight(request) {
    /**
     * Prefer a consumer-supplied global Prism (e.g. from a CDN script tag).
     * Skip this path when globalThis.Prism is the same object as our bundled
     * import — that case must use the bundled loader so existing tests and
     * the normal npm path behave correctly.
     * When the official autoloader plugin is present, highlightAllUnder
     * triggers grammar loading on demand, so even an "unsupported" early
     * return is correct only when no autoloader is configured.
     */
    const globalPrism = (globalThis as { Prism?: PrismGlobal | undefined }).Prism;
    if (globalPrism && globalPrism !== PrismCore) {
      /**
       *
       */
      const resolvedAvailable = Boolean(globalPrism.languages[request.language]);
      request.codeElement.className = resolvedAvailable
        ? `language-${request.language}`
        : "language-none";
      globalPrism.highlightAllUnder(request.root);
      return resolvedAvailable ? "highlighted" : "unsupported";
    }

    try {
      /**
       *
       */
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

  registerGrammar(language: string, loader: () => Promise<unknown>): void {
    registerPrismGrammar(language, loader);
  },

  /**
   * Absolute URL of the Prism Tomorrow Night theme stylesheet.
   */
  themeUrl: PRISM_THEME_URL,
};

export { prismAdapter };
