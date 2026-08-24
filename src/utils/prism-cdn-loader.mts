import prismComponentsRaw from "prismjs/components.json" with { type: "json" };

/**
 * Default component base — cdnjs, pinned to the bundled Prism version.
 * Keep in sync with PRISM_THEME_URL in prism-adapter.mts and the prismjs
 * devDependency in package.json.
 */
const DEFAULT_GRAMMAR_BASE_URL =
  "https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/";

/** Active base URL; null disables auto-fetch. */
let grammarBaseUrl: null | string = DEFAULT_GRAMMAR_BASE_URL;

/**
 * Returns true when grammar auto-fetch is enabled (base URL is not null).
 * Used by the probe path to guard the CDN probe without calling resolveCdnThunk.
 */
export const isFetchEnabled = (): boolean => grammarBaseUrl !== null;

/**
 * Sets the base URL for runtime grammar fetching, or disables fetching
 * with null. Pure state: the negative-cache clear is the caller's job
 * (see setGrammarBaseUrl in prism-language-loader.mts).
 */
const setBaseUrl = (url: null | string): void => {
  grammarBaseUrl = url;
};

/**
 * Builds the component URL for a canonical grammar name.
 * @returns The URL, or null when auto-fetch is disabled.
 */
const buildGrammarUrl = (language: string): null | string =>
  grammarBaseUrl === null ? null : `${grammarBaseUrl}prism-${language}.min.js`;

/**
 * Guards the dynamic-probe path: only plain lowercase hyphen-word names
 * may be interpolated into a grammar URL. Catalog languages bypass this
 * (components.json keys are trusted); arbitrary consumer input is not.
 * @param language - Resolved language name after alias resolution.
 * @returns true when the name is safe to build a probe URL from.
 */
const PROBE_SAFE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const isProbingSafeLanguageName = (language: string): boolean =>
  PROBE_SAFE_NAME.test(language);


/**
 * True when the language has an object definition in the Prism catalog
 * (all 297 entries are objects; the "meta" key is skipped).
 */
const isCatalogLanguage = (language: string): boolean => {
  if (language === "meta") return false;
  /**
   *
   */
  const definition = (prismComponentsRaw.languages as Record<string, unknown>)[language];
  return typeof definition === "object" && definition !== null;
};

/**
 * Returns a lazy import thunk for a catalog language, or undefined when
 * auto-fetch is disabled or the language is not in the catalog. The thunk
 * is created, never executed, here.
 */
const resolveCdnThunk = (
  language: string,
): (() => Promise<unknown>) | undefined => {
  const url = buildGrammarUrl(language);
  if (url === null) return undefined;
  if (!isCatalogLanguage(language)) return undefined;
  return () => import(/* @vite-ignore */ url);
};

export {
  buildGrammarUrl,
  isCatalogLanguage,
  resolveCdnThunk,
  setBaseUrl,
};
