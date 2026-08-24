/**
 * Optional capability: an engine that accepts runtime grammar registration.
 */
export interface GrammarRegistry {
  registerGrammar(language: string, loader: () => Promise<unknown>): void;
}

/**
 * Engine-agnostic syntax highlighting contract. Components depend on this
 * interface, never on a concrete engine.
 */
export interface Highlighter {
  /**
   * Minimal fallback <style> injected when themeUrl fails to load; null means no fallback exists.
   * When a target Document is supplied, the element is created in that document's realm.
   * Omitting the argument (or passing undefined) uses the global document.
   */
  createFallbackStyle(target?: Document): HTMLStyleElement | null;
  /**
   * Ensures the grammar is available, assigns the language class to codeElement,
   * and highlights the root subtree. Never throws; failures resolve as "unsupported".
   */
  highlight(request: HighlightRequest): Promise<HighlightOutcome>;
  /**
   * Absolute URL of the engine theme stylesheet, or null when the engine styles inline
   * (no <link> is injected).
   */
  readonly themeUrl: null | string;
}

/**
 * Outcome of a highlight request; "highlighted" means the grammar resolved and markup was produced.
 * "unavailable" means the grammar could not be loaded after bounded retry (only possible when
 * the Prism adapter's bounded-retry policy is enabled — WU3+).
 */
export type HighlightOutcome =
  | "highlighted"
  | "unsupported"
  | { attempts: number; reason: "fetch-disabled" | "retry-exhausted"; status: "unavailable" };

/**
 * Everything the highlighter needs to colorize one <code-tab> instance.
 */
export interface HighlightRequest {
  /**
   * The <code> element; the highlighter assigns its own language class
   * ("language-<language>" on success, "language-none" on unsupported).
   */
  readonly codeElement: HTMLElement;
  /**
   * Language identifier as written by the component (already lowercased, HubL pre-mapped to jinja2).
   * Used verbatim in the success class name.
   */
  readonly language: string;
  /**
   * Shadow root whose subtree gets highlighted after the class assignment.
   */
  readonly root: ShadowRoot;
}
