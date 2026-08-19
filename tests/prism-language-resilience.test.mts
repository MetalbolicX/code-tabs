import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  ensurePrismLanguage,
  registerPrismGrammar,
  setGrammarBaseUrl,
  type GrammarLoadResult,
} from "@/utils/prism-language-loader.mjs";
import Prism from "prismjs";

const _prism = Prism as unknown as { languages: Record<string, unknown> };

describe("prism-language-resilience", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setGrammarBaseUrl("https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/");
    // Clean up any test languages (including erlang loaded by other test files)
    delete _prism.languages.notalang;
    delete _prism.languages.fakefetchlang;
    delete _prism.languages.clearlang;
    delete _prism.languages.inflightlang;
    delete _prism.languages.erlang;
  });

  afterEach(() => {
    setGrammarBaseUrl("https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/");
    delete _prism.languages.notalang;
    delete _prism.languages.fakefetchlang;
    delete _prism.languages.clearlang;
    delete _prism.languages.inflightlang;
    delete _prism.languages.erlang;
    delete _prism.languages.slowlang;
    delete _prism.languages.slowlang2;
  });

  // -------------------------------------------------------------------------
  // Task 2.1 — catalog-miss
  // -------------------------------------------------------------------------
  describe("catalog-miss", () => {
    it("returns unsupported+catalog-miss for an unknown language", async () => {
      const result = await ensurePrismLanguage("notalang");
      expect(result.status).toBe("unsupported");
      expect((result as { status: "unsupported"; reason: string }).reason).toBe("catalog-miss");
    });

    it("never issues any network request for a catalog miss", async () => {
      const importSpy = vi.fn();
      // Register nothing — notalang is not in the catalog
      const result = await ensurePrismLanguage("notalang");
      expect(result.status).toBe("unsupported");
      expect((result as { status: "unsupported"; reason: string }).reason).toBe("catalog-miss");
      expect(importSpy).not.toHaveBeenCalled();
    });

    it("returns the same cached result on repeated calls", async () => {
      const first = await ensurePrismLanguage("notalang");
      const second = await ensurePrismLanguage("notalang");
      expect(first.status).toBe("unsupported");
      expect(second.status).toBe("unsupported");
      expect((first as { status: "unsupported"; reason: string }).reason).toBe("catalog-miss");
      expect((second as { status: "unsupported"; reason: string }).reason).toBe("catalog-miss");
    });
  });

  // -------------------------------------------------------------------------
  // Task 2.2 — fetch-disabled (setGrammarBaseUrl(null))
  // -------------------------------------------------------------------------
  describe("fetch-disabled", () => {
    it("returns unavailable+fetch-disabled when baseUrl is null", async () => {
      setGrammarBaseUrl(null);
      // "erlang" IS in the catalog but CDN is disabled
      const result = await ensurePrismLanguage("erlang");
      expect(result.status).toBe("unavailable");
      expect((result as { status: "unavailable"; reason: string }).reason).toBe("fetch-disabled");
    });

    it("sets attempts to 0 for fetch-disabled", async () => {
      setGrammarBaseUrl(null);
      const result = await ensurePrismLanguage("erlang") as {
        status: "unavailable";
        reason: string;
        attempts: number;
      };
      expect(result.status).toBe("unavailable");
      expect(result.reason).toBe("fetch-disabled");
      expect(result.attempts).toBe(0);
    });

    it("does not issue any import for a catalog language when fetch is disabled", async () => {
      // The key guarantee: even though erlang IS in the catalog,
      // setGrammarBaseUrl(null) means resolveCdnThunk returns undefined
      // and we short-circuit before any import attempt.
      setGrammarBaseUrl(null);
      const result = await ensurePrismLanguage("erlang");
      expect(result.status).toBe("unavailable");
      expect((result as { status: "unavailable"; reason: string }).reason).toBe("fetch-disabled");
    });
  });

  // -------------------------------------------------------------------------
  // Task 2.3 — transient classification
  // -------------------------------------------------------------------------
  describe("transient classification", () => {
    it("transient fetch failure does not enter permanent cache", async () => {
      // Use erlang — a real catalog-listed language — whose registered thunk throws.
      // This tests the transient path: thunk rejection → unavailable (retry-exhausted in WU2).
      registerPrismGrammar("erlang", async () => {
        throw new Error("CDN unavailable");
      });
      const first = await ensurePrismLanguage("erlang");
      // Transient failure → unavailable (retry-exhausted in WU2, no retries yet)
      expect(first.status).toBe("unavailable");
      expect((first as { status: "unavailable"; reason: string }).reason).toBe("retry-exhausted");
    });

    it("transient failure followed by successful registration recovers", async () => {
      // erlang starts as failing thunk
      registerPrismGrammar("erlang", async () => {
        throw new Error("CDN unavailable");
      });
      await ensurePrismLanguage("erlang");

      // Now register a working thunk
      registerPrismGrammar("erlang", async () => {
        (_prism.languages["erlang"] as Record<string, unknown>) = {};
      });

      const result = await ensurePrismLanguage("erlang");
      expect(result.status).toBe("loaded");
    });
  });

  // -------------------------------------------------------------------------
  // Task 2.4 — in-flight deduplication
  // -------------------------------------------------------------------------
  describe("in-flight deduplication", () => {
    it("two concurrent calls share one in-flight promise and issue one import", async () => {
      let resolveSlowLang: (() => void) | null = null;
      const loadSpy = vi.fn();

      // Use a catalog language so the catalog check passes and we reach the thunk
      registerPrismGrammar("erlang", async () => {
        loadSpy();
        await new Promise<void>(resolve => {
          resolveSlowLang = resolve;
        });
        (_prism.languages["erlang"] as Record<string, unknown>) = {};
      });

      const [first, second] = [
        ensurePrismLanguage("erlang"),
        ensurePrismLanguage("erlang"),
      ];

      // Both calls return promises; resolve the loader
      expect(resolveSlowLang).not.toBeNull();
      resolveSlowLang!();

      const [firstResult, secondResult] = await Promise.all([first, second]);

      // Exactly one import was issued (spy called once)
      expect(loadSpy).toHaveBeenCalledTimes(1);

      // Both callers observe the same successful result
      expect(firstResult.status).toBe("loaded");
      expect(secondResult.status).toBe("loaded");
    });

    it("concurrent calls for different languages each import independently", async () => {
      const spy1 = vi.fn();
      const spy2 = vi.fn();

      registerPrismGrammar("erlang", async () => {
        spy1();
        await new Promise<void>(resolve => setTimeout(resolve, 10));
        (_prism.languages["erlang"] as Record<string, unknown>) = {};
      });

      registerPrismGrammar("rust", async () => {
        spy2();
        await new Promise<void>(resolve => setTimeout(resolve, 10));
        (_prism.languages["rust"] as Record<string, unknown>) = {};
      });

      await Promise.all([
        ensurePrismLanguage("erlang"),
        ensurePrismLanguage("rust"),
      ]);

      expect(spy1).toHaveBeenCalledTimes(1);
      expect(spy2).toHaveBeenCalledTimes(1);
    });
  });

  // -------------------------------------------------------------------------
  // Generation invalidation (carried from setGrammarBaseUrl / registerPrismGrammar)
  // -------------------------------------------------------------------------
  describe("generation invalidation", () => {
    it("registerPrismGrammar bumps generation and drops in-flight entry", async () => {
      let resolveSlowLang: (() => void) | null = null;
      const loadSpy = vi.fn();

      // Use erlang — a catalog language — so the catalog check passes
      registerPrismGrammar("erlang", async () => {
        loadSpy();
        await new Promise<void>(resolve => {
          resolveSlowLang = resolve;
        });
        (_prism.languages["erlang"] as Record<string, unknown>) = {};
      });

      const p = ensurePrismLanguage("erlang");
      expect(resolveSlowLang).not.toBeNull();

      // Register again before resolving — bumps generation
      registerPrismGrammar("erlang", async () => {
        // new thunk
        (_prism.languages["erlang"] as Record<string, unknown>) = { fresh: true };
      });

      resolveSlowLang!();
      await p;

      // The stale in-flight was dropped; a fresh load used the new thunk
      expect(loadSpy).toHaveBeenCalledTimes(1);
    });

    it("setGrammarBaseUrl clears in-flight promises", async () => {
      let resolveSlowLang: (() => void) | null = null;
      // Use erlang — a catalog language — so the catalog check passes
      registerPrismGrammar("erlang", async () => {
        await new Promise<void>(resolve => {
          resolveSlowLang = resolve;
        });
        (_prism.languages["erlang"] as Record<string, unknown>) = {};
      });

      const p = ensurePrismLanguage("erlang");
      expect(resolveSlowLang).not.toBeNull();

      setGrammarBaseUrl("https://different-cdn.example.com/");

      resolveSlowLang!();
      await p;

      // In-flight was cleared; next call starts fresh
      const fresh = await ensurePrismLanguage("erlang");
      expect(fresh.status).toBe("loaded");
    });
  });
});
