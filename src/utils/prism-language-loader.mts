import Prism from "prismjs";

/** Result of a {@link ensurePrismLanguage} call. */
export type PrismLoadResult = "loaded" | "unsupported";

/**
 * Languages registered by the Prism core bundle.
 * `Prism.languages[key]` is already defined after `import Prism from "prismjs"`,
 * so these never need a dynamic component import.
 */
const CORE_LANGUAGES = new Set([
  "markup", "html", "xml", "svg", "mathml", "ssml", "atom", "rss",
  "css", "clike", "javascript", "js",
]);

/**
 * Maps common user-facing language identifiers to their canonical Prism component names
 * (the `<name>` in `prismjs/components/prism-<name>.min.js`).
 * All keys are already lowercased; lookup should use a lowercased input.
 */
const LANGUAGE_ALIASES: ReadonlyMap<string, string> = new Map([
  // Script
  ["js", "javascript"],
  ["ts", "typescript"],
  ["tsx", "tsx"],
  ["jsx", "jsx"],
  // Shells
  ["sh", "bash"],
  ["shell", "bash"],
  ["zsh", "bash"],
  // Data / config
  ["yml", "yaml"],
  ["md", "markdown"],
  ["dockerfile", "docker"],
  ["tf", "hcl"],
  // Languages with special characters in their common names
  ["c#", "csharp"],
  ["c++", "cpp"],
  ["f#", "fsharp"],
  ["objective-c", "objectivec"],
  // Template engines — HubL is pre-normalized to "jinja2" by the caller
  ["jinja2", "django"],
  ["jinja", "django"],
  ["nunjucks", "twig"],
  ["njk", "twig"],
]);

/**
 * Tracks resolved language names that have already been attempted (success or failure)
 * to avoid duplicate dynamic imports across multiple `<code-tab>` instances.
 */
const attemptedLanguages = new Set<string>();

/**
 * Resolves a user-supplied language identifier to the canonical Prism component name.
 *
 * @param language - Lowercase language string from `data-language`.
 * @returns The Prism component name to use for both `Prism.languages` lookup and dynamic import.
 */
const resolveLanguage = (language: string): string =>
  LANGUAGE_ALIASES.get(language) ?? language;

/**
 * Ensures the Prism grammar for `language` is available, dynamically importing the
 * Prism component module when needed.
 *
 * ### Resolution order
 * 1. If `Prism.languages[resolved]` already exists (core bundle or previously loaded
 *    component) → returns `"loaded"` synchronously via the async wrapper.
 * 2. If the resolved name was already attempted but failed → returns `"unsupported"`
 *    immediately without a second network request.
 * 3. Otherwise, dynamically imports `prismjs/components/prism-<resolved>.min.js`.
 *    On success, returns `"loaded"`; on failure (module not found), logs a warning
 *    and returns `"unsupported"`.
 *
 * @param language - The value of `data-language`, already normalized to lowercase.
 * @returns `"loaded"` when the grammar is available after the call; `"unsupported"`
 *   when the component module does not exist in `prismjs`.
 */
export const ensurePrismLanguage = async (
  language: string,
): Promise<PrismLoadResult> => {
  const resolved = resolveLanguage(language);

  // Grammar already registered — Prism core or a previously loaded component.
  if (CORE_LANGUAGES.has(resolved) || Prism.languages[resolved]) return "loaded";

  // Avoid re-attempting a previously failed import.
  if (attemptedLanguages.has(resolved)) return "unsupported";

  attemptedLanguages.add(resolved);

  try {
    // `@vite-ignore` suppresses Vite's static-analysis warning for the template literal.
    // At runtime, Node / the browser resolves this path inside `prismjs/components/`.
    await import(/* @vite-ignore */ `prismjs/components/prism-${resolved}.min.js`);
    return Prism.languages[resolved] ? "loaded" : "unsupported";
  } catch {
    console.warn(
      `[code-tab] Prism grammar not found for "${language}" — rendering as plain text.`,
    );
    return "unsupported";
  }
};
