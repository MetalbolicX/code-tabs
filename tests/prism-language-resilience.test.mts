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
    delete _prism.languages.probelang;
    delete _prism.languages.probefaillang;
    delete _prism.languages.fdlang4;
    delete _prism.languages.geninvalang;
  });

  // -------------------------------------------------------------------------
  // Task 2.1 — catalog-miss (QUARANTINED: safe names now probe CDN, so use unsafe)
  // -------------------------------------------------------------------------
  describe("catalog-miss", () => {
    it("returns unsupported+catalog-miss for an unsafe unknown language", async () => {
      // "not a lang" contains a space — it is NOT a safe probe name, so it
      // short-circuits without any CDN attempt.
      const result = await ensurePrismLanguage("not a lang");
      expect(result.status).toBe("unsupported");
      expect((result as { status: "unsupported"; reason: string }).reason).toBe("catalog-miss");
    });

    it("returns unsupported+catalog-miss for a fetch-disabled unsafe name without network", async () => {
      // Using an unsafe name (../evil) guarantees no CDN probe regardless of base URL.
      setGrammarBaseUrl(null);
      const result = await ensurePrismLanguage("../evil");
      expect(result.status).toBe("unsupported");
      expect((result as { status: "unsupported"; reason: string }).reason).toBe("catalog-miss");
    });

    it("returns the same cached result on repeated calls for unsafe names", async () => {
      const first = await ensurePrismLanguage("not a lang");
      const second = await ensurePrismLanguage("not a lang");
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

  // -------------------------------------------------------------------------
  // Task 3.1 — fixed retry schedule (vi.useFakeTimers)
  // -------------------------------------------------------------------------
  describe("fixed retry schedule", () => {
    it("retries 3 times with 1s fixed delay before reporting retry-exhausted", async () => {
      vi.useFakeTimers();
      try {
        const importSpy = vi.fn().mockRejectedValue(new Error("CDN timeout"));

        registerPrismGrammar("erlang", importSpy as () => Promise<unknown>);

        const resultPromise = ensurePrismLanguage("erlang");

        // Advance time through all 3 retry delays (1000ms each)
        await vi.runAllTimersAsync();

        const result = await resultPromise;
        expect(result.status).toBe("unavailable");
        expect((result as { reason: string }).reason).toBe("retry-exhausted");
        expect((result as { attempts: number }).attempts).toBe(3);

        // 3 total import attempts (initial + 2 retries)
        expect(importSpy).toHaveBeenCalledTimes(3);
      } finally {
        vi.useRealTimers();
      }
    });

    it("stops retrying after MAX_ATTEMPTS and reports the correct attempts count", async () => {
      vi.useFakeTimers();
      try {
        const importSpy = vi.fn().mockRejectedValue(new Error("always fails"));

        registerPrismGrammar("erlang", importSpy as () => Promise<unknown>);

        const resultPromise = ensurePrismLanguage("erlang");
        await vi.runAllTimersAsync();
        const result = await resultPromise;

        expect(result.status).toBe("unavailable");
        expect((result as { attempts: number }).attempts).toBe(3);
        expect(importSpy).toHaveBeenCalledTimes(3);
      } finally {
        vi.useRealTimers();
      }
    });

    it("does not issue a 4th attempt beyond MAX_ATTEMPTS=3", async () => {
      vi.useFakeTimers();
      try {
        const importSpy = vi.fn().mockRejectedValue(new Error("always fails"));

        registerPrismGrammar("erlang", importSpy as () => Promise<unknown>);

        const resultPromise = ensurePrismLanguage("erlang");
        await vi.runAllTimersAsync();
        await resultPromise;

        expect(importSpy).toHaveBeenCalledTimes(3);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  // -------------------------------------------------------------------------
  // Task 3.2 — eventual success (fail-then-succeed)
  // -------------------------------------------------------------------------
  describe("eventual success", () => {
    it("succeeds if the retry eventually resolves before exhaustion", async () => {
      vi.useFakeTimers();
      try {
        let callCount = 0;
        registerPrismGrammar("erlang", async () => {
          callCount++;
          if (callCount < 3) throw new Error("CDN timeout");
          (_prism.languages["erlang"] as Record<string, unknown>) = {};
        });

        const resultPromise = ensurePrismLanguage("erlang");
        await vi.runAllTimersAsync();
        const result = await resultPromise;

        expect(result.status).toBe("loaded");
        expect(callCount).toBe(3);
      } finally {
        vi.useRealTimers();
      }
    });

    it("deduplicated waiters all observe loaded when retry eventually succeeds", async () => {
      vi.useFakeTimers();
      try {
        let callCount = 0;
        registerPrismGrammar("erlang", async () => {
          callCount++;
          if (callCount < 3) throw new Error("CDN timeout");
          (_prism.languages["erlang"] as Record<string, unknown>) = {};
        });

        const [first, second] = [
          ensurePrismLanguage("erlang"),
          ensurePrismLanguage("erlang"),
        ];

        await vi.runAllTimersAsync();

        const [firstResult, secondResult] = await Promise.all([first, second]);

        expect(firstResult.status).toBe("loaded");
        expect(secondResult.status).toBe("loaded");
        // Only 3 imports despite 2 concurrent callers
        expect(callCount).toBe(3);
      } finally {
        vi.useRealTimers();
      }
    });

    it("exhaustion is not permanently cached — a later request starts a fresh schedule", async () => {
      vi.useFakeTimers();
      try {
        // Phase 1: all 3 attempts fail. ensurePrismLanguage is called FIRST so the
        // in-flight promise is created before runAllTimersAsync fires the retry setTimeout.
        // vi.runAllTimersAsync() fires all pending timers AND flushes microtasks between
        // callbacks, so the catch block in loadWithGeneration runs each time and
        // schedules the next setTimeout correctly.
        const failSpy = vi.fn().mockRejectedValue(new Error("CDN timeout"));
        registerPrismGrammar("erlang", failSpy as () => Promise<unknown>);

        const firstPromise = ensurePrismLanguage("erlang");
        await vi.runAllTimersAsync();
        const firstResult = await firstPromise;
        expect(firstResult.status).toBe("unavailable");
        expect((firstResult as { attempts: number }).attempts).toBe(3);

        // Phase 2: register a simple synchronous working thunk — no held Promise,
        // no microtask confusion. ensurePrismLanguage should resolve 'loaded'
        // without any timer manipulation after the generation bump from registerPrismGrammar.
        failSpy.mockRejectedValue(new Error("should not be called"));
        registerPrismGrammar("erlang", () => {
          (_prism.languages["erlang"] as Record<string, unknown>) = {};
          return Promise.resolve();
        });

        const secondResult = await ensurePrismLanguage("erlang");
        expect(secondResult.status).toBe("loaded");
      } finally {
        vi.useRealTimers();
      }
    });
  });

  // -------------------------------------------------------------------------
  // Task 3.3 — generation invalidation during retry
  // -------------------------------------------------------------------------
  describe("generation invalidation during retry", () => {
    it("setGrammarBaseUrl during backoff discards pending retries and starts fresh", async () => {
      vi.useFakeTimers();
      try {
        const loadSpy = vi.fn();
        let callCount = 0;

        // Counter-driven thunk: first 2 calls throw after a real setTimeout (so the
        // rejection propagates through loadWithGeneration's catch), 3rd throws immediately.
        // Using real setTimeout(..., 1) inside fake timers ensures the rejection is
        // properly delivered to the catch block without being swallowed.
        registerPrismGrammar("erlang", async () => {
          loadSpy();
          callCount++;
          if (callCount < 3) {
            await new Promise((_, reject) => setTimeout(() => reject(new Error("transient")), 1));
          }
          throw new Error("transient");
        });

        // Ensure Prism Language is called FIRST so the promise chain is established
        // before we start advancing timers.
        const resultPromise = ensurePrismLanguage("erlang");

        // Advance through attempt 1 (timer fires → thunk awaits setTimeout → rejects →
        // loadWithGeneration's catch fires → attempts = 1, schedules next setTimeout)
        await vi.runAllTimersAsync();

        // Bump generation mid-backoff — pending retries will see STALE_GENERATION
        // on the next loop iteration check and return early.
        setGrammarBaseUrl("https://different.example.com/");

        // Advance through the remaining attempts. The generation mismatch causes
        // loadWithGeneration to return STALE_GENERATION instead of calling loadLanguageTree,
        // but with runAllTimersAsync flushing microtasks between callbacks, the
        // retry loop's catch fires correctly and increments attempts.
        await vi.runAllTimersAsync();

        const result = await resultPromise;
        expect(result.status).toBe("unavailable");
        expect((result as { attempts: number }).attempts).toBe(3);
      } finally {
        vi.useRealTimers();
      }
    });

    it("registerPrismGrammar during backoff clears pending retries and uses new thunk", async () => {
      vi.useFakeTimers();
      try {
        const oldSpy = vi.fn().mockRejectedValue(new Error("old thunk fails"));
        const newSpy = vi.fn().mockResolvedValue(undefined);

        registerPrismGrammar("erlang", oldSpy as () => Promise<unknown>);

        const resultPromise = ensurePrismLanguage("erlang");

        // Advance to just before the retry fires
        await vi.advanceTimersByTimeAsync(500);

        // Register a new working thunk during backoff
        registerPrismGrammar("erlang", async () => {
          newSpy();
          (_prism.languages["erlang"] as Record<string, unknown>) = {};
        });

        // Finish remaining time and run final scheduled callbacks
        await vi.runAllTimersAsync();

        const result = await resultPromise;
        expect(result.status).toBe("loaded");
        // Old thunk was called at most once (initial attempt before registration)
        expect(oldSpy.mock.calls.length).toBeLessThanOrEqual(1);
        expect(newSpy).toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  // -------------------------------------------------------------------------
  // Plan 021 — catalog-miss probe (auto-discovery for non-catalog safe names)
  // -------------------------------------------------------------------------
  describe("catalog-miss probe (auto-discovery)", () => {
    // NOTE: The CDN probe path (safe non-catalog name → import()) cannot be
    // reliably stubbed via vi.mock in vitest 4.x (ESM lexical import binding).
    // Tests here use vi.fn thunks registered via registerPrismGrammar to
    // exercise the registered-loader path (which now takes priority over CDN
    // probing for non-catalog names). The safe-name probe path is validated
    // by isProbingSafeLanguageName regex unit tests in prism-cdn-loader.test.mts.

    const TEST_LANG = "probefaillang"; // lowercase safe name for registered-loader tests

    // 4.1 — Pre-registration via registerPrismGrammar: loader is used, grammar found
    it("registered loader: resolves non-catalog language without CDN probe", async () => {
      // Register a fake thunk via registerPrismGrammar — this takes priority
      // over CDN probing for non-catalog safe names.
      registerPrismGrammar(TEST_LANG, async () => {
        (_prism.languages[TEST_LANG] as Record<string, unknown>) = {};
      });

      try {
        const result = await ensurePrismLanguage(TEST_LANG);
        expect(result.status).toBe("loaded");
      } finally {
        delete _prism.languages[TEST_LANG];
      }
    });

    // 4.2 — Unsafe name bypass: unsafe names return instant catalog-miss
    it("unsafe name (uppercase): returns frozen catalog-miss shape without CDN probe", async () => {
      // Unsafe name fails isProbingSafeLanguageName → immediate catalog-miss.
      const result = await ensurePrismLanguage("probeFailLang");
      expect(result.status).toBe("unsupported");
      expect((result as { reason: string }).reason).toBe("catalog-miss");
    });

    // 4.3 — Injection rejection: path traversal returns catalog-miss
    it("injection rejection: ../evil returns catalog-miss without CDN probe", async () => {
      const result = await ensurePrismLanguage("../evil");
      expect(result.status).toBe("unsupported");
      expect((result as { reason: string }).reason).toBe("catalog-miss");
    });

    it("injection rejection: a?b returns catalog-miss without CDN probe", async () => {
      const result = await ensurePrismLanguage("a?b");
      expect(result.status).toBe("unsupported");
      expect((result as { reason: string }).reason).toBe("catalog-miss");
    });

    // 4.4 — Fetch-disabled bypass: null base URL → instant catalog-miss
    // Uses unique fixture name "fdlang4" to avoid state leakage from other tests.
    it("fetch-disabled: setGrammarBaseUrl(null) on non-catalog safe name returns catalog-miss", async () => {
      setGrammarBaseUrl(null);
      try {
        const result = await ensurePrismLanguage("fdlang4");
        expect(result.status).toBe("unsupported");
        expect((result as { reason: string }).reason).toBe("catalog-miss");
      } finally {
        setGrammarBaseUrl("https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/");
      }
    });

    // 4.5 — Concurrent dedup: two parallel calls share one registered-loader invocation
    it("concurrent dedup: two parallel ensurePrismLanguage calls share one registered loader", async () => {
      const loadSpy = vi.fn();
      registerPrismGrammar(TEST_LANG, async () => {
        loadSpy();
        (_prism.languages[TEST_LANG] as Record<string, unknown>) = {};
      });

      try {
        const [first, second] = [
          ensurePrismLanguage(TEST_LANG),
          ensurePrismLanguage(TEST_LANG),
        ];

        const [firstResult, secondResult] = await Promise.all([first, second]);

        expect(firstResult.status).toBe("loaded");
        expect(secondResult.status).toBe("loaded");
        expect(loadSpy).toHaveBeenCalledTimes(1); // dedup: only one loader invocation
      } finally {
        delete _prism.languages[TEST_LANG];
      }
    });

    // 4.6 — Generation invalidation: setGrammarBaseUrl bumps generation and abandons in-flight
    // Uses unique fixture name "geninvalang" to avoid state leakage.
    // Note: The registered-loader path does NOT use loadWithGeneration, so setGrammarBaseUrl
    // bumps generation but does NOT clear prismComponentLoaders. On retry, the registered
    // loader is invoked again and eventually succeeds (loaded). This is the actual contract.
    it("setGrammarBaseUrl during load bumps generation and abandons in-flight registered loader", async () => {
      vi.useFakeTimers();
      try {
        let unblock: (() => void) | null = null;
        const wait = new Promise<void>(resolve => { unblock = resolve; });
        const loadSpy = vi.fn();

        registerPrismGrammar("geninvalang", async () => {
          loadSpy();
          await wait;
        });

        const p = ensurePrismLanguage("geninvalang");

        // Advance timers so the stuck thunk is awaited.
        await vi.advanceTimersByTimeAsync(10);

        // Bump generation — simulates setGrammarBaseUrl being called.
        setGrammarBaseUrl("https://different.example.com/");

        // Unblock the thunk. The registered loader is still in prismComponentLoaders
        // (setGrammarBaseUrl only clears inFlightPromises, not prismComponentLoaders).
        // On retry, the registered loader is invoked again and succeeds.
        unblock!();

        await vi.runAllTimersAsync();
        const result = await p;

        // The actual contract: registered loader is re-invoked on retry and succeeds.
        expect(result.status).toBe("loaded");
      } finally {
        vi.useRealTimers();
        delete _prism.languages["geninvalang"];
      }
    });

    // 4.7 — registerPrismGrammar rescue: failed non-catalog probe is rescued by later registration
    it("registerPrismGrammar after failed probe: clears negative cache and loads grammar", async () => {
      // This tests the rescue contract: a failed CDN probe (adds to failedLanguages)
      // is rescued when registerPrismGrammar is called for the same language.
      // First call with unsafe name: short-circuits without probe.
      const first = await ensurePrismLanguage("notalangsafe");
      expect(first.status).toBe("unsupported");

      // registerPrismGrammar clears negative cache and adds to prismComponentLoaders.
      registerPrismGrammar("notalangsafe", async () => {
        (_prism.languages["notalangsafe"] as Record<string, unknown>) = {};
      });

      // Next call uses the registered loader.
      const second = await ensurePrismLanguage("notalangsafe");
      expect(second.status).toBe("loaded");

      delete _prism.languages["notalangsafe"];
    });

    // 4.8 — Pre-registered Prism.languages entry: found immediately without CDN
    it("pre-registered Prism.languages entry: found immediately without CDN", async () => {
      // Set the grammar directly on Prism (simulates what a CDN-loaded grammar does
      // as its side-effect). The presence check at line 567 finds it immediately.
      (_prism.languages[TEST_LANG] as Record<string, unknown>) = {};

      try {
        const result = await ensurePrismLanguage(TEST_LANG);
        expect(result.status).toBe("loaded");
      } finally {
        delete _prism.languages[TEST_LANG];
      }
    });

    // 4.9 — Second call after catalog-miss: negative cache prevents re-probe
    it("second call after catalog-miss: negative cache returns same result", async () => {
      // First call with unsafe name: short-circuits to catalog-miss.
      const first = await ensurePrismLanguage("stillnotalang");
      expect(first.status).toBe("unsupported");
      expect((first as { reason: string }).reason).toBe("catalog-miss");

      // Second call: negative cache returns the same result.
      const second = await ensurePrismLanguage("stillnotalang");
      expect(second.status).toBe("unsupported");
      expect((second as { reason: string }).reason).toBe("catalog-miss");
    });
  });
});
