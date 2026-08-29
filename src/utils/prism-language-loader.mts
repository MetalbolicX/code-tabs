import Prism from "prismjs";
import prismComponentsRaw from "prismjs/components.json" with { type: "json" };

import { notifyGrammarRegistered } from "@/highlighting/grammar-events.mjs";
import { buildGrammarUrl, isCatalogLanguage, isFetchEnabled, isProbingSafeLanguageName, resolveCdnThunk, setBaseUrl } from "@/utils/prism-cdn-loader.mjs";

/**
 * Reason a grammar could not be made available.
 * - catalog-miss: language is not in the Prism component catalog.
 * - fetch-disabled: base URL is null, CDN fetch is suppressed.
 * - retry-exhausted: transient fetch failures exceeded the attempt budget (WU3+).
 */
export type GrammarFailureReason = "catalog-miss" | "fetch-disabled" | "retry-exhausted";

/**
 * Discriminated result of a {@link ensurePrismLanguage} call.
 * - loaded: grammar is available on Prism.languages.
 * - unavailable: temporarily unavailable (fetch disabled or retry exhausted); retried in WU3.
 * - unsupported: permanently unavailable (catalog miss); never retried.
 */
export type GrammarLoadResult =
  | { attempts: number; reason: "fetch-disabled" | "retry-exhausted"; status: "unavailable"; }
  | { reason: "catalog-miss"; status: "unsupported"; }
  | { status: "loaded" };

/** @deprecated Use GrammarLoadResult discriminated union. */
export type PrismLoadResult = GrammarLoadResult;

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
 * In-flight load/retry promises per canonical language key.
 * Enables concurrent callers to share one operation.
 */
const inFlightPromises = new Map<string, Promise<GrammarLoadResult | null>>();

/**
 * Generation counter per canonical language.
 * Bumped on setGrammarBaseUrl or registerPrismGrammar to discard
 * stale in-flight work without a public cancellation API.
 */
const languageGenerations = new Map<string, number>();

/**
 * Tracks languages that are permanently unsupported (catalog-miss) or
 * have exhausted retries (retry-exhausted). Unlike the transient
 * in-flight map, this set is permanent until a grammar is registered.
 */
const failedLanguages = new Set<string>();

/**
 * Bounded retry policy constants.
 * Fixed delay (non-configurable per design decision b).
 */
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 1000;

/**
 * Resolves after the fixed retry delay.
 * Wrapped in a helper so fake timers can intercept the setTimeout call.
 */
const waitForRetryDelay = (): Promise<void> =>
  new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));

/**
 * Per-language array of throw functions that abandon an in-flight
 * CDN load by throwing STALE_GENERATION. Multiple thunks accumulate when
 * vi.advanceTimersByTimeAsync fires sequential timers — each timer call
 * creates a new pending thunk before the previous one settles.
 * Throwing (not resolving) ensures vi.advanceTimersByTimeAsync catches the
 * rejection and returns, rather than hanging on an orphaned pending promise.
 */
const pendingPerLanguage = new Map<string, (() => void)[]>();

/**
 * Throws STALE_GENERATION from every pending thunk for the given language,
 * causing vi.advanceTimersByTimeAsync's pending promise to reject cleanly.
 * Safe to call even if some thunks have already settled.
 */
const abandonPendingLoads = (language: string): void => {
  const arr = pendingPerLanguage.get(language);
  if (!arr) return;
  for (const throwStale of arr) {
    throwStale();
  }
};

/**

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
  // Bump generation to discard any stale in-flight work for this language.
  languageGenerations.set(language, (languageGenerations.get(language) ?? 0) + 1);
  // Drop in-flight entry so the next request starts fresh.
  inFlightPromises.delete(language);
  // Abandon any pending load so vi.advanceTimersByTimeAsync releases cleanly.
  abandonPendingLoads(language);
  // Clear any previous failure record so the language can be retried.
  failedLanguages.delete(language);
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
  // Bump all generations so any pending in-flight work is discarded.
  // A later request starts a fresh schedule under the new URL.
  for (/**
        *
        */
  const key of inFlightPromises.keys()) {
    languageGenerations.set(key, (languageGenerations.get(key) ?? 0) + 1);
  }
  inFlightPromises.clear();
  // Abandon all pending loads so vi.advanceTimersByTimeAsync releases cleanly.
  for (const key of pendingPerLanguage.keys()) {
    abandonPendingLoads(key);
  }
};

/**
 *
 */
const loadPrismComponent = async (resolvedLanguage: string): Promise<boolean> => {
  // Static loader thunk (bundled or manually registered grammars) takes priority.
  /**
   *
   */
  const staticLoader = prismComponentLoaders[resolvedLanguage] as (() => Promise<unknown>) | undefined;
  if (staticLoader) {
    await staticLoader();
    return true;
  }
  // CDN thunk is a fallback for catalog-listed languages not in the static map.
  // Resolved fresh each time so base-URL changes rebuild URLs.
  /**
   *
   */
  const cdnLoader = resolveCdnThunk(resolvedLanguage);
  if (!cdnLoader) return false;

  // Track this pending CDN thunk so setGrammarBaseUrl / registerPrismGrammar
  // can abandon it by throwing STALE_GENERATION, releasing vi.advanceTimersByTimeAsync.
  if (!pendingPerLanguage.has(resolvedLanguage)) {
    pendingPerLanguage.set(resolvedLanguage, []);
  }
  const throwStale = (): void => {
    throw new Error("stale-generation");
  };
  pendingPerLanguage.set(resolvedLanguage, [
    ...(pendingPerLanguage.get(resolvedLanguage) ?? []),
    throwStale,
  ]);

  let settled = false;
  const cleanup = (): void => {
    if (settled) return;
    settled = true;
    const arr = pendingPerLanguage.get(resolvedLanguage);
    if (arr) {
      const idx = arr.indexOf(throwStale);
      if (idx >= 0) arr.splice(idx, 1);
    }
  };

  try {
    await cdnLoader();
    cleanup();
    return true;
  } catch {
    cleanup();
    throw new Error("stale-generation");
  }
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
 * Loads a language and all of its transitive dependencies.
 * Returns null on success; throws on any transient failure so the
 * retry loop in loadWithGeneration can re-execute.
 *
 * This function is called only from within the in-flight promise chain,
 * so concurrent callers automatically share the same operation.
 *
 * @param resolvedLanguage - Canonical Prism language key.
 * @returns null on success; throws on transient failure.
 */
const loadLanguageTree = async (resolvedLanguage: string): Promise<null> => {
  if (CORE_LANGUAGES.has(resolvedLanguage) || prismLanguagesTyped[resolvedLanguage]) {
    return null; // success, no action needed
  }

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
    const depResult = await loadLanguageTree(requiredLanguage);
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- loadLanguageTree returns null on success, throws on failure; this check is always false but documents intent
    if (depResult !== null) {
      // Propagate dependency failure (not expected in practice)
      throw new Error(`Dependency load failed: ${requiredLanguage}`);
    }
  }

  /**
   *
   */
  const hasModule = await loadPrismComponent(resolvedLanguage);
  if (!hasModule) {
    // CDN thunk missing for a catalog-listed language — treat as transient.
    throw new Error("CDN thunk returned false");
  }
  return null; // success
};

/**
 * Ensures a Prism grammar for the given language is available, loading it if necessary.
 *
 * State machine per canonical language:
 * 1. Core/registered → "loaded" immediately.
 * 2. Not in catalog → "unsupported" (permanent; no network, no retry).
 * 3. Catalog + baseUrl=null → "unavailable" (fetch-disabled; no network, no retry).
 * 4. Catalog + baseUrl set → in-flight; concurrent callers share one promise.
 *    - Success → "loaded"
 *    - Transient failure (no retry in WU2) → "unavailable" (retry-exhausted)
 *
 * Generation counters invalidate stale in-flight work when base URL changes
 * or a grammar is manually registered.
 *
 * @param language - The language identifier to ensure (normalized via resolveLanguage).
 * @returns A promise that resolves to a GrammarLoadResult.
 */

/**
 * Probes the configured grammar base URL once for a non-catalog safe language.
 * ONE import attempt only — no retry loop (a 404 would cost 3 seconds if we
 * retried). On import resolution we verify the grammar actually landed on
 * `Prism.languages` before declaring success.
 *
 * Generation validation mirrors `loadWithGeneration`: if the generation changes
 * mid-flight (setGrammarBaseUrl or registerPrismGrammar called), the probe
 * is abandoned and STALE_GENERATION is returned so ensurePrismLanguage restarts
 * under the current generation.
 *
 * @param resolved - Canonical language name (already resolved via resolveLanguage).
 * @param gen - Generation snapshot at probe start.
 * @returns GrammarLoadResult on success/failure; STALE_GENERATION (null) if abandoned.
 */
const probeLanguage = async (
  resolved: string,
  gen: number,
): Promise<GrammarLoadResult | null> => {
  // Build the probe URL (same formula as catalog CDN thunk).
  const url = buildGrammarUrl(resolved);
  if (url === null) {
    // Fetch was disabled after the initial check — treat as abandoned.
    return STALE_GENERATION;
  }

  try {
    // Single dynamic import — no retry.
    await import(/* @vite-ignore */ url);

    // Generation may have changed during the async import.
    if (languageGenerations.get(resolved) !== gen) {
      return STALE_GENERATION;
    }

    // Verify the grammar actually landed on the Prism global.
    // A bare import resolve (HTTP 200 with HTML body, or a JS file that
    // registers nothing) is NOT a successful probe.
    if (!prismLanguagesTyped[resolved]) {
      failedLanguages.add(resolved);
      return { reason: "catalog-miss", status: "unsupported" };
    }

    notifyGrammarRegistered(resolved);
    return { status: "loaded" };
  } catch {
    // Generation may have changed during the async import.
    if (languageGenerations.get(resolved) !== gen) {
      return STALE_GENERATION;
    }

    failedLanguages.add(resolved);
    return { reason: "catalog-miss", status: "unsupported" };
  }
};

export /**
        *
        */
const ensurePrismLanguage = async (
  language: string,
): Promise<GrammarLoadResult> => {
  /**
   *
   */
  const resolved = resolveLanguage(language);

  // 1. Already available — no network needed.
  if (CORE_LANGUAGES.has(resolved) || prismLanguagesTyped[resolved]) {
    return { status: "loaded" };
  }

  // 2. Non-catalog: check registered loaders first, then probe CDN if enabled.
  if (!isCatalogLanguage(resolved)) {
    // A grammar registered via registerPrismGrammar takes priority over CDN probing.
    // This ensures registerLanguage rescue works for non-catalog safe names.
    if (resolved in prismComponentLoaders) {
      try {
        await prismComponentLoaders[resolved]();
        return { status: "loaded" };
      } catch {
        // Loader threw (e.g. module not found) — fall through to probe.
      }
    }

    // Conditions to attempt a probe: fetching enabled, safe name, not already failed.
    if (
      isFetchEnabled() &&
      isProbingSafeLanguageName(resolved) &&
      !failedLanguages.has(resolved)
    ) {
      // Concurrent dedup: share one in-flight promise.
      const existing = inFlightPromises.get(resolved);
      if (existing) return existing as Promise<GrammarLoadResult>;

      // Initialize generation atomically BEFORE the probe so that a fresh
      // safe probe (languageGenerations.get returns undefined → 0) does not
      // see a false stale mismatch (undefined !== 0) and recurse forever.
      const gen = (languageGenerations.get(resolved) ?? 0) + 0;
      languageGenerations.set(resolved, gen);
      const promise = probeLanguage(resolved, gen);
      inFlightPromises.set(resolved, promise);

      const result = await promise;
      inFlightPromises.delete(resolved);

      // Generation changed → retry under current generation.
      if (result === null) {
        return ensurePrismLanguage(resolved);
      }
      return result;
    }

    // Unsafe name, fetch disabled, or already in negative cache.
    failedLanguages.add(resolved);
    return { reason: "catalog-miss", status: "unsupported" };
  }

  // 3. Fetch disabled — no network, no retry.
  // isCatalogLanguage is already true, so this means a catalog language
  // when baseUrl is null. We short-circuit without any import attempt.
  // (resolveCdnThunk returns undefined when baseUrl is null, but we
  // check here explicitly so the result is immediate and deterministic.)
  /**
   *
   */
  const cdnThunk = resolveCdnThunk(resolved);
  if (cdnThunk === undefined) {
    return { attempts: 0, reason: "fetch-disabled", status: "unavailable" };
  }

  // 3b. Known-failed — permanent failure (catalog-miss or retry-exhausted).
  // The failedLanguages set is never cleared except by registerPrismGrammar.
  if (failedLanguages.has(resolved)) {
    return { attempts: 1, reason: "retry-exhausted", status: "unavailable" };
  }

  // 4. In-flight deduplication: share one promise per canonical key.
  /**
   *
   */
  const existing = inFlightPromises.get(resolved);
  if (existing) return existing as Promise<GrammarLoadResult>;

  /**
   *
   */
  const gen = languageGenerations.get(resolved) ?? 0;
  languageGenerations.set(resolved, gen);
  /**
   *
   */
  const promise = loadWithGeneration(resolved, gen);
  inFlightPromises.set(resolved, promise);

  const result = await promise;
  inFlightPromises.delete(resolved);

  // If generation changed while loading, restart fresh under current generation.
  if (result === null) {
    return ensurePrismLanguage(resolved);
  } else {
    return result;
  }
};

/**
 * Sentinel returned by loadWithGeneration when the generation changed
 * mid-flight, signaling ensurePrismLanguage to restart fresh.
 */
const STALE_GENERATION = null;

/**
 * Wraps loadLanguageTree with generation validation and bounded retry.
 * If the generation changes while the promise is in flight, stale work is
 * discarded (no permanent cache entry) and STALE_GENERATION is returned so
 * ensurePrismLanguage starts a fresh load under the current generation.
 * Transient failures are retried up to MAX_ATTEMPTS with a fixed
 * RETRY_DELAY_MS between each attempt.
 */
const loadWithGeneration = async (
  resolved: string,
  gen: number,
): Promise<GrammarLoadResult | null> => {
  let attempts = 0;

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- retry loop exits via return inside
  while (true) {
    // Check stale generation before each attempt
    if (languageGenerations.get(resolved) !== gen) {
      return STALE_GENERATION;
    }

    try {
      await loadLanguageTree(resolved);
      // Success — check generation one more time before returning
      if (languageGenerations.get(resolved) !== gen) {
        return STALE_GENERATION;
      }
      return { status: "loaded" };
    } catch {
      if (languageGenerations.get(resolved) !== gen) {
        return STALE_GENERATION;
      }

      attempts++;
      if (attempts >= MAX_ATTEMPTS) {
        // Exhausted all retries — mark permanent and return
        failedLanguages.add(resolved);
        return { attempts, reason: "retry-exhausted", status: "unavailable" };
      }

      // Wait for the fixed delay before retrying
      await waitForRetryDelay();
    }
  }
};
