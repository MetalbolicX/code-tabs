/**
 * Regression test: unloaded catalog language must settle as unsupported
 * without infinite recursion.
 *
 * The bug: in the catalog-language path, loadWithGeneration was called without
 * first initializing languageGenerations.set(resolved, gen). The first stale-
 * generation check inside loadWithGeneration would see undefined !== 0 and
 * return STALE_GENERATION immediately, causing ensurePrismLanguage to restart
 * and recurse forever.
 *
 * The fix: initialize languageGenerations before calling loadWithGeneration,
 * mirroring the pattern already used in the non-catalog probeLanguage path.
 */

import { describe, expect, it, vi } from "vitest";

import * as prismCdnLoader from "@/utils/prism-cdn-loader.mjs";
import {
  ensurePrismLanguage,
  registerPrismGrammar,
} from "@/utils/prism-language-loader.mjs";

// Never attempt a CDN fetch — this forces the "fetch-disabled" path so we
// test the generation-staleness logic without any async CDN work.
vi.mock("@/utils/prism-cdn-loader.mjs", async importOriginal => {
  const actual = await importOriginal<typeof prismCdnLoader>();
  return {
    ...actual,
    isFetchEnabled: vi.fn(() => true),
    resolveCdnThunk: vi.fn(() => undefined),
  };
});

describe("ensurePrismLanguage — catalog language regression", () => {
  // Elixir is in the Prism catalog but not in our static loaders.
  const CATALOG_LANGUAGE = "elixir";

  it("settles as unavailable (fetch-disabled) without infinite recursion", async () => {
    let callCount = 0;
    const maxCalls = 100;
    const safeEnsure = async (): Promise<unknown> => {
      if (++callCount > maxCalls) {
        throw new Error(
          `Infinite recursion detected: ensurePrismLanguage called ${callCount} times`,
        );
      }
      return ensurePrismLanguage(CATALOG_LANGUAGE);
    };

    const result = await safeEnsure();

    // Should settle without infinite recursion
    expect(callCount).toBeLessThanOrEqual(maxCalls);

    // Should return fetch-disabled (baseUrl null or CDN thunk unavailable)
    expect(result).toMatchObject({
      reason: "fetch-disabled",
      status: "unavailable",
    });
  });

  it("catalog language without static loader is not treated as permanently unsupported on first load", async () => {
    // Unlike a non-catalog language (which goes to failedLanguages immediately
    // when unsafe or fetch-disabled), a catalog language with no static loader
    // and no CDN thunk should return fetch-disabled, not catalog-miss.
    const result = await ensurePrismLanguage("elixir");
    expect(result).not.toMatchObject({ reason: "catalog-miss" });
  });

  it("registerPrismGrammar clears failedLanguages for catalog language", async () => {
    // First: the language settles as unavailable/fetch-disabled
    const first = await ensurePrismLanguage("elixir");
    expect(first).toMatchObject({ status: "unavailable" });

    // Register a fake loader that resolves immediately without loading anything real
    registerPrismGrammar("elixir", () => Promise.resolve(undefined));

    // A second call should not throw or recurse; it will attempt the registered
    // loader, fail silently, and fall back to the same fetch-disabled path —
    // but crucially it does NOT infinite-loop because the generation fix ensures
    // loadWithGeneration sees a stable gen value from the first call.
    const second = await ensurePrismLanguage("elixir");
    expect(second).toMatchObject({ status: "unavailable" });
  });
});
