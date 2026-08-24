import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { ensurePrismLanguage, registerPrismGrammar, setGrammarBaseUrl } from "@/utils/prism-language-loader.mjs";
import Prism from "prismjs";

describe("prism-cdn-loader", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setGrammarBaseUrl("https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/");
  });

  afterEach(() => {
    // Clean up any grammars loaded by this test file to avoid polluting shared Prism state
    const typedPrism = Prism as unknown as { languages: Record<string, unknown> };
    delete typedPrism.languages.erlang;
    delete typedPrism.languages.testlang;
    delete typedPrism.languages.prioritylang;
    delete typedPrism.languages.clearlang;
    delete typedPrism.languages.retryLang;
    delete typedPrism.languages.otherlang;
  });

  describe("buildGrammarUrl", () => {
    it("returns the cdnjs URL for erlang by default", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.buildGrammarUrl("erlang")).toBe(
        "https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/prism-erlang.min.js",
      );
    });

    it("returns null when auto-fetch is disabled", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      cdn.setBaseUrl(null);
      expect(cdn.buildGrammarUrl("erlang")).toBe(null);
    });

    it("uses a custom base URL when set", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      cdn.setBaseUrl("https://my-cdn.example.com/components/");
      expect(cdn.buildGrammarUrl("erlang")).toBe(
        "https://my-cdn.example.com/components/prism-erlang.min.js",
      );
    });
  });

  describe("resolveCdnThunk", () => {
    it("returns undefined for a non-catalog language", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.resolveCdnThunk("notalang")).toBe(undefined);
    });

    it("returns undefined when auto-fetch is disabled", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      cdn.setBaseUrl(null);
      // With baseUrl null, resolveCdnThunk always returns undefined regardless of catalog
      expect(cdn.resolveCdnThunk("notalang")).toBe(undefined);
    });

    it("does not throw at creation time", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(() => cdn.resolveCdnThunk("notalang")).not.toThrow();
    });
  });

  describe("isCatalogLanguage", () => {
    it("returns true for erlang (catalog language)", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isCatalogLanguage("erlang")).toBe(true);
    });

    it("returns false for notalang (not in catalog)", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isCatalogLanguage("notalang")).toBe(false);
    });

    it("returns false for meta (the only non-language entry)", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isCatalogLanguage("meta")).toBe(false);
    });
  });

  describe("isProbingSafeLanguageName", () => {
    it("returns true for erlang (lowercase word)", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isProbingSafeLanguageName("erlang")).toBe(true);
    });

    it("returns true for brainfuck (lowercase word)", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isProbingSafeLanguageName("brainfuck")).toBe(true);
    });

    it("returns true for pure-basic (hyphenated lowercase word)", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isProbingSafeLanguageName("pure-basic")).toBe(true);
    });

    it("returns false for ../evil (path traversal)", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isProbingSafeLanguageName("../evil")).toBe(false);
    });

    it("returns false for a?b (contains ?)", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isProbingSafeLanguageName("a?b")).toBe(false);
    });

    it("returns false for a b (contains space)", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isProbingSafeLanguageName("a b")).toBe(false);
    });

    it("returns false for `a;b` (contains semicolon)", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isProbingSafeLanguageName("`a;b")).toBe(false);
    });

    it("returns false for A-B (uppercase)", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isProbingSafeLanguageName("A-B")).toBe(false);
    });

    it("returns false for empty string", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isProbingSafeLanguageName("")).toBe(false);
    });

    it("returns false for name containing /", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isProbingSafeLanguageName("a/b")).toBe(false);
    });

    it("returns false for name containing backslash", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isProbingSafeLanguageName("a\\b")).toBe(false);
    });

    it("returns false for name containing #", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isProbingSafeLanguageName("a#b")).toBe(false);
    });

    it("returns false for name containing &", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      expect(cdn.isProbingSafeLanguageName("a&b")).toBe(false);
    });
  });

  describe("map-miss fallback", () => {
    it("registered thunks keep priority: CDN is not consulted for a registered language", async () => {
      const cdn = await import("@/utils/prism-cdn-loader.mjs");
      const spy = vi.spyOn(cdn, "resolveCdnThunk");

      const registeredThunk = () =>
        import("prismjs").then((m) => {
          (m as unknown as { default: { languages: Record<string, unknown> } }).default.languages.prioritylang = {};
        });

      registerPrismGrammar("prioritylang", registeredThunk);
      await ensurePrismLanguage("prioritylang");

      expect(spy).not.toHaveBeenCalled();
    });
  });
});

describe("setGrammarBaseUrl", () => {
  afterEach(() => {
    setGrammarBaseUrl("https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/");
    // Clean up erlang loaded by the map-miss fallback test so state doesn't leak
    const typedPrism = Prism as unknown as { languages: Record<string, unknown> };
    delete typedPrism.languages.erlang;
    delete typedPrism.languages.prioritylang;
  });

  it("null disables CDN auto-fetch so catalog languages become unavailable", async () => {
    setGrammarBaseUrl(null);
    // markup is a CORE language, so it returns loaded immediately.
    const coreResult = await ensurePrismLanguage("markup");
    expect(coreResult.status).toBe("loaded");
    // erlang is not a CORE language; with CDN disabled it should be unavailable (fetch-disabled).
    const erlangResult = await ensurePrismLanguage("erlang") as {
      status: string;
      reason: string;
      attempts: number;
    };
    expect(erlangResult.status).toBe("unavailable");
    expect(erlangResult.reason).toBe("fetch-disabled");
    expect(erlangResult.attempts).toBe(0);
  });

  it("null makes non-catalog languages unsupported without network access", async () => {
    setGrammarBaseUrl(null);
    // nonexistentlang is not in the catalog; it should return catalog-miss immediately.
    const result = await ensurePrismLanguage("nonexistentlang") as {
      status: string;
      reason: string;
    };
    expect(result.status).toBe("unsupported");
    expect(result.reason).toBe("catalog-miss");
  });

  it("setting a custom base URL does not throw", () => {
    expect(() => setGrammarBaseUrl("https://my-cdn.example.com/components/")).not.toThrow();
  });
});
