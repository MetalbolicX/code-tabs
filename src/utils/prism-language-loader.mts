import Prism from "prismjs";
import prismComponentsRaw from "prismjs/components.json" with { type: "json" };

import { notifyGrammarRegistered } from "@/highlighting/grammar-events.mjs";
import { resolveCdnThunk, setBaseUrl } from "@/utils/prism-cdn-loader.mjs";

/** Result of a {@link ensurePrismLanguage} call. */
export type PrismLoadResult = "loaded" | "unsupported";

interface PrismComponentsDefinition {
  languages: Record<string, PrismLanguageDefinition | string>;
}

interface PrismLanguageDefinition {
  alias?: string | string[];
  require?: string | string[];
}

// Cast the raw JSON import to our typed interface
/**
 *
 */
const prismComponents = prismComponentsRaw as PrismComponentsDefinition;

// Declare Prism.languages type for TypeScript
type PrismLanguages = Record<string, unknown>;
 
/**
 *
 */
const prismLanguagesTyped = (Prism as unknown as { languages: PrismLanguages }).languages;

/**
 * Languages registered by the Prism core bundle.
 * `Prism.languages[key]` is already defined after `import Prism from "prismjs"`,
 * so these never need a dynamic component import.
 */
const CORE_LANGUAGES = new Set([
  "atom", "clike", "css", "html", "javascript", "js", "markup", "mathml",
  "rss", "ssml", "svg", "xml",
]);

/**
 * Maps common user-facing language identifiers to their canonical Prism component names
 * (the `<name>` in `prismjs/components/prism-<name>.min.js`).
 * All keys are already lowercased; lookup should use a lowercased input.
 */
const LANGUAGE_ALIASES: ReadonlyMap<string, string> = new Map([
  // Languages with special characters in their common names
  ["c#", "csharp"],
  ["c++", "cpp"],
  ["dockerfile", "docker"],
  ["f#", "fsharp"],
  // Template engines — HubL is pre-normalized to "jinja2" by the caller
  ["jinja2", "django"],
  ["jinja", "django"],
  // Script
  ["js", "javascript"],
  ["jsx", "jsx"],
  ["md", "markdown"],
  ["njk", "twig"],
  ["nunjucks", "twig"],
  ["objective-c", "objectivec"],
  // Shells
  ["sh", "bash"],
  ["shell", "bash"],
  ["tf", "hcl"],
  ["ts", "typescript"],
  ["tsx", "tsx"],
  // Data / config
  ["yml", "yaml"],
  ["zsh", "bash"],
]);

/**
 *
 */
const toList = (value: string | string[] | undefined): string[] => {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
};

/**
 *
 */
const prismAliasMap = Object.entries(prismComponents.languages).reduce(
  (aliases, [languageKey, definition]) => {
    if (languageKey === "meta") return aliases;
    if (typeof definition === "string") return aliases;

    for (/**
          *
          */
    const alias of toList(definition.alias)) {
      aliases.set(alias.toLowerCase(), languageKey);
    }

    return aliases;
  },
  new Map<string, string>(),
);

/**
 * Tracks resolved language names that have already been attempted (success or failure)
 * to avoid duplicate dynamic imports across multiple `<code-tab>` instances.
 */
const unsupportedLanguages = new Set<string>();
/**
 *
 */
const loadingLanguages = new Set<string>();

/**
 * Static import map for Prism grammar components — replaces `import.meta.glob`.
 *
 * Each entry is a lazy () => import("...") thunk. Keys are canonical Prism
 * grammar names (e.g. "typescript", "python"). `loadPrismComponent` looks up
 * by resolved language name directly.
 *
 * The 21 grammars here cover the most commonly-used languages for a code-snippet
 * library. This is a deliberate committed-support surface: languages outside this
 * set resolve to "unsupported". The set is a superset of what the README/demo
 * uses, and matches the glob's effective key set from the original
 * `import.meta.glob("/node_modules/prismjs/components/prism-*.min.js")`.
 *
 * Keys are intentionally not camelCase (they are grammar names), so
 * naming-convention and sort-objects are disabled for this object.
 */
/* eslint-disable perfectionist/sort-objects */
/**
 *
 */
const prismComponentLoaders: Record<string, () => Promise<unknown>> = {
  /**
   *
   */
  markup: () => import("prismjs/components/prism-markup.min.js"),
  /**
   *
   */
  css: () => import("prismjs/components/prism-css.min.js"),
  /**
   *
   */
  clike: () => import("prismjs/components/prism-clike.min.js"),
  /**
   *
   */
  javascript: () => import("prismjs/components/prism-javascript.min.js"),
  /**
   *
   */
  typescript: () => import("prismjs/components/prism-typescript.min.js"),
  /**
   *
   */
  jsx: () => import("prismjs/components/prism-jsx.min.js"),
  /**
   *
   */
  tsx: () => import("prismjs/components/prism-tsx.min.js"),
  /**
   *
   */
  json: () => import("prismjs/components/prism-json.min.js"),
  /**
   *
   */
  yaml: () => import("prismjs/components/prism-yaml.min.js"),
  /**
   *
   */
  python: () => import("prismjs/components/prism-python.min.js"),
  /**
   *
   */
  java: () => import("prismjs/components/prism-java.min.js"),
  /**
   *
   */
  c: () => import("prismjs/components/prism-c.min.js"),
  /**
   *
   */
  cpp: () => import("prismjs/components/prism-cpp.min.js"),
  /**
   *
   */
  csharp: () => import("prismjs/components/prism-csharp.min.js"),
  /**
   *
   */
  go: () => import("prismjs/components/prism-go.min.js"),
  /**
   *
   */
  rust: () => import("prismjs/components/prism-rust.min.js"),
  /**
   *
   */
  ruby: () => import("prismjs/components/prism-ruby.min.js"),
  /**
   *
   */
  php: () => import("prismjs/components/prism-php.min.js"),
  /**
   *
   */
  sql: () => import("prismjs/components/prism-sql.min.js"),
  /**
   *
   */
  bash: () => import("prismjs/components/prism-bash.min.js"),
  /**
   *
   */
  markdown: () => import("prismjs/components/prism-markdown.min.js"),
};
/* eslint-enable perfectionist/sort-objects */

/**
 * Registers a loader thunk for a Prism grammar not shipped in the static map.
 * @param language - Canonical grammar name (e.g. "elixir"); also matched after alias resolution.
 * @param loader - Lazy import thunk, e.g. `() => import("prismjs/components/prism-elixir.min.js")`.
 */
export /**
         *
         */
const registerPrismGrammar = (language: string, loader: () => Promise<unknown>): void => {
  if (typeof language !== "string" || language.length === 0) {
    console.warn("[code-tabs] registerLanguage ignored: name must be a non-empty string.");
    return;
  }
  prismComponentLoaders[language] = loader;
  unsupportedLanguages.delete(language);
  notifyGrammarRegistered(language);
};

/**
 * Configures runtime auto-fetch of non-bundled grammars.
 * - url: component base (e.g. "https://my-cdn.example.com/components/")
 * - null: disables auto-fetch (CSP-locked or fully offline consumers)
 * Changing the base clears the unsupported-languages cache so previously
 * failed languages are attempted again.
 */
export /**
         *
         */
const setGrammarBaseUrl = (url: null | string): void => {
  setBaseUrl(url);
  unsupportedLanguages.clear();
};

/**
 *
 */
const loadPrismComponent = async (resolvedLanguage: string): Promise<boolean> => {
  const existing = prismComponentLoaders[resolvedLanguage] as (() => Promise<unknown>) | undefined;
  const importComponent = existing ?? resolveCdnThunk(resolvedLanguage);
  if (!importComponent) return false;
  prismComponentLoaders[resolvedLanguage] = importComponent;

  await importComponent();
  return true;
};


/**
 * Resolve a Prism language identifier by consulting known alias maps.
 * @description
 * The function checks LANGUAGE_ALIASES first, then prismAliasMap, and falls
 * back to the original input when no mapping is found.
 *
 * @param language - The language identifier or alias to resolve.
 * @returns The canonical Prism language identifier, or the original input if no mapping exists.
 */
const resolveLanguage = (language: string): string =>
  LANGUAGE_ALIASES.get(language) ?? prismAliasMap.get(language) ?? language;

/**
 * Returns the list of Prism language identifiers required by the given language.
 * @description
 * Looks up the language definition in `prismComponents.languages` using the provided
 * `resolvedLanguage` key. If no definition is found or the definition is a string
 * (an alias), an empty array is returned. Otherwise the definition's `require`
 * field is coerced to a list via `toList`, each entry is lower-cased and passed
 * through `resolveLanguage` before being returned.
 *
 * @param resolvedLanguage - The resolved language key used to look up the language definition.
 * @returns An array of resolved language identifiers that the given language depends on.
 * @see prismComponents
 * @see toList
 * @see resolveLanguage
 */
const getRequiredLanguages = (resolvedLanguage: string): string[] => {
  /**
   *
   */
  const definition = prismComponents.languages[resolvedLanguage];
  if (!definition || typeof definition === "string") return [];

  return toList(definition.require)
    .map(requiredLanguage => resolveLanguage(requiredLanguage.toLowerCase()));
};

/**
 * Attempts to ensure a Prism language and all of its transitive dependencies are loaded.
 * @description
 * The function is asynchronous and performs the following:
 * - If the language is one of CORE_LANGUAGES or already present on Prism.languages, resolves to true immediately.
 * - If the language is currently being loaded (tracked in loadingLanguages), resolves to true immediately to avoid duplicate work.
 * - Otherwise, marks the language as loading, recursively ensures all required languages (via getRequiredLanguages) are loaded,
 *   attempts to load the Prism component for the language (via loadPrismComponent), and then returns whether the language
 *   is available on Prism.languages.
 *
 * Side effects:
 * - Mutates loadingLanguages by adding the language at start and removing it in a finally block.
 * - May call getRequiredLanguages and loadPrismComponent, which may mutate Prism.languages.
 *
 * Concurrency/semantics notes:
 * - If another caller has already begun loading the same language, this function will return true immediately (it does not wait
 *   for the in-progress load to complete).
 * - If any dependency load returns false, this function resolves to false.
 *
 * @param resolvedLanguage - The Prism language id to ensure is loaded (e.g., "javascript", "tsx").
 * @returns A Promise that resolves to true if the language is present (or considered loading/already loaded) after this call,
 *          or false if loading failed for this language or any of its dependencies.
 * @throws Any exception thrown by underlying operations (for example, if getRequiredLanguages or loadPrismComponent throws),
 *         since exceptions are not caught within this function (only a finally block is used to clear the loading flag).
 */
const loadLanguageTree = async (resolvedLanguage: string): Promise<boolean> => {
  if (CORE_LANGUAGES.has(resolvedLanguage) || prismLanguagesTyped[resolvedLanguage]) {
    return true;
  }

  if (loadingLanguages.has(resolvedLanguage)) return true;
  loadingLanguages.add(resolvedLanguage);

  try {
    /**
     *
     */
    const requiredLanguages = getRequiredLanguages(resolvedLanguage);
    for (/**
          *
          */
    const requiredLanguage of requiredLanguages) {
      /**
       *
       */
      const isDependencyLoaded = await loadLanguageTree(requiredLanguage);
      if (!isDependencyLoaded) return false;
    }

    /**
     *
     */
    const hasModule = await loadPrismComponent(resolvedLanguage);
    if (!hasModule) return false;

    return Boolean(prismLanguagesTyped[resolvedLanguage]);
  } finally {
    loadingLanguages.delete(resolvedLanguage);
  }
};

/**
 * Ensures a Prism grammar for the given language is available, loading it if necessary.
 * @description
 * The language identifier is first normalized via `resolveLanguage`. If the resolved language
 * is a core Prism language or is already registered in `Prism.languages`, the promise resolves
 * to `"loaded"`. If the language is known to be unsupported, the promise resolves to
 * `"unsupported"`. Otherwise this function attempts to load the language dependency tree via
 * `loadLanguageTree`. On successful load it resolves to `"loaded"`. If loading fails (or an
 * exception is thrown), the resolved language is added to `unsupportedLanguages`, a warning is
 * logged, and the promise resolves to `"unsupported"`.
 *
 * Side effects:
 * - May add the resolved language to the `unsupportedLanguages` set when loading fails or the
 *   language is unsupported.
 * - Logs a console warning when an unexpected error occurs while loading.
 *
 * This function never throws; errors are caught and mapped to the `"unsupported"` result.
 *
 * @param language - The language identifier to ensure (will be normalized via `resolveLanguage`).
 * @returns A promise that resolves to `"loaded"` if the grammar is available or successfully loaded,
 *          or `"unsupported"` if the grammar could not be found or loaded.
 */
export /**
        *
        */
const ensurePrismLanguage = async (
  language: string,
): Promise<PrismLoadResult> => {
  /**
   *
   */
  const resolved = resolveLanguage(language);

  // Grammar already registered — Prism core or a previously loaded component.
  if (CORE_LANGUAGES.has(resolved) || prismLanguagesTyped[resolved]) return "loaded";

  if (unsupportedLanguages.has(resolved)) return "unsupported";

  try {
    /**
     *
     */
    const isLanguageLoaded = await loadLanguageTree(resolved);
    if (isLanguageLoaded) return "loaded";

    unsupportedLanguages.add(resolved);
    return "unsupported";
  } catch {
    unsupportedLanguages.add(resolved);
    console.warn(
      `[code-tab] Prism grammar not found for "${language}" — rendering as plain text.`,
    );
    return "unsupported";
  }
};
