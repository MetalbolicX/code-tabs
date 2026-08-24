/* eslint-disable perfectionist/sort-imports --
   ORDER IS LOAD-BEARING: this module snapshots globalThis.Prism BEFORE
   the bundled prismjs core factory runs its unconditional
   `window.Prism = PrismCore` assignment. Moving this import below
   "prismjs" silently breaks the CDN global-Prism recipe. The ordering
   regression test lives in tests/prism-global-snapshot.test.mts. */
import { isPrismLike, readPrismGlobalSnapshot } from "@/highlighting/prism-global-snapshot.mjs";
import PrismCore from "prismjs";
/* eslint-enable perfectionist/sort-imports */

import type { GrammarRegistry, Highlighter } from "@/highlighting/port.mjs";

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
 * Undo the bundled prismjs core's unconditional `window.Prism = PrismCore`
 * assignment when the consumer supplied their own instance via CDN script
 * tags: restore the snapshotted global so consumer code (and CDN component
 * imports referenced by registerLanguage thunks) keeps hitting THEIR
 * instance — the same one this adapter drives.
 */
const consumerSnapshot = readPrismGlobalSnapshot();
if (consumerSnapshot && (globalThis as { Prism?: unknown }).Prism !== consumerSnapshot) {
  (globalThis as { Prism?: unknown }).Prism = consumerSnapshot;
}

/**
 * Prism.js implementation of the {@link Highlighter} port.
 * Absorbs all Prism-specific logic: grammar loading, tokenization, theme URL,
 * and fallback CSS injection.
 */
const prismAdapter: GrammarRegistry & Highlighter = {
  createFallbackStyle(target?: Document) {
    /**
     *
     */
    const doc = target ?? document;
    const style = doc.createElement("style");
    style.setAttribute("data-prism-fallback", "");
    style.textContent = PRISM_FALLBACK_CSS;
    return style;
  },
  async highlight(request) {
    /**
     * Prefer a consumer-supplied global Prism (e.g. from a CDN script tag).
     * Use the snapshot when available (Recipe 1: consumer CDN Prism survived
     * the bundled core's clobber). Fall back to the live global when no
     * snapshot exists but a test has set window.Prism directly (existing
     * tests). Skip this path when globalThis.Prism is the bundled import —
     * that case must use the bundled loader so existing tests and the normal
     * npm path behave correctly.
     */
    const liveGlobal = (globalThis as { Prism?: unknown }).Prism;
    /**
     *
     */
    const liveCandidate = liveGlobal === PrismCore ? undefined : liveGlobal;
    /**
     *
     */
    const globalPrism = readPrismGlobalSnapshot() ?? (isPrismLike(liveCandidate) ? liveCandidate : undefined);
    if (globalPrism) {
      /**
       *
       */
      const globalLanguages = globalPrism.languages;
      /**
       *
       */
      const hadGrammarInitially = Boolean(globalLanguages[request.language]);
      request.codeElement.className = `language-${request.language}`;
      globalPrism.highlightAllUnder(request.root);

      if (hadGrammarInitially) return "highlighted";

      // Grammar not yet available — the global Prism's autoloader may be
      // fetching it (Recipe 1), or `registerLanguage` may have just been
      // called (Recipe 2). Poll briefly and re-tokenize when it arrives.
      /**
       *
       */
      const DEADLINE_MS = 3000;
      /**
       *
       */
      const INTERVAL_MS = 100;
      /**
       *
       */
      const deadline = Date.now() + DEADLINE_MS;
      while (Date.now() < deadline) {
        await new Promise<void>((r) => setTimeout(r, INTERVAL_MS));
        if (globalLanguages[request.language]) {
          request.codeElement.className = `language-${request.language}`;
          globalPrism.highlightAllUnder(request.root);
          return "highlighted";
        }
      }
      return "unsupported";
    }

    try {
      /**
       *
       */
      const result = await ensurePrismLanguage(request.language);
      if (result.status === "loaded") {
        request.codeElement.className = `language-${request.language}`;
        (PrismCore as unknown as { highlightAllUnder: (node: Node) => void }).highlightAllUnder(request.root);
        return "highlighted";
      } else if (result.status === "unavailable") {
        // Transient failure after bounded retry — pass through with reason so
        // code-tab can enrich the highlight-error detail.
        request.codeElement.className = "language-none";
        (PrismCore as unknown as { highlightAllUnder: (node: Node) => void }).highlightAllUnder(request.root);
        return result;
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
