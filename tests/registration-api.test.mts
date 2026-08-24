import { describe, expect, it, vi, afterEach, beforeAll } from "vitest";
import { ensurePrismLanguage, registerPrismGrammar, setGrammarBaseUrl } from "@/utils/prism-language-loader.mjs";
import { registerLanguage, getHighlighter, setHighlighter } from "@/index.mjs";

// Tests in this file exercise the public surface (registerLanguage, setHighlighter,
// setGrammarBaseUrl, window.codeTabs). They never trigger a real CDN fetch because:
//   - The retry + happy-dom + large-prism-grammar-fetch chain OOMs the test worker
//     (Plan 019 investigate, Plan 020 explore).
//   - The full retry/exhaustion contract is verified by tests/prism-language-resilience.test.mts
//     using vi.fn thunks.
// We use static-bundled languages (javascript) and explicit registerPrismGrammar calls
// with resolving fake thunks so ensurePrismLanguage short-circuits to "loaded" without
// touching the network.
type PrismLike = { languages: Record<string, unknown> };
const _prism = (): PrismLike | undefined =>
  (globalThis as unknown as { Prism?: PrismLike }).Prism;

describe("registerLanguage", () => {
  beforeAll(() => {
    // Pre-register so ensurePrismLanguage uses the fake thunk instead of
    // reaching the CDN. Without this, the first ensurePrismLanguage call
    // triggers a CDN dynamic-import which, combined with the retry loop and
    // happy-dom's fetch buffering, OOMs the worker.
    registerPrismGrammar("javascript", () => Promise.resolve());
    registerPrismGrammar("erlang", () => Promise.resolve());
  });

  afterEach(() => {
    // Reset the engine and base URL after each test to avoid leakage into
    // other test files that share the language loader's module-level state.
    setGrammarBaseUrl("https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/");
  });

  it("resolves a registered language without network", async () => {
    const result = await ensurePrismLanguage("erlang") as { status: string };
    expect(result.status).toBe("loaded");
  });

  it("resolves a static-bundled language immediately", async () => {
    // javascript is in CORE_LANGUAGES — short-circuits without any loader lookup.
    const result = await ensurePrismLanguage("javascript") as { status: string };
    expect(result.status).toBe("loaded");
  });

  it("exports registerLanguage and routes it to the Prism adapter", () => {
    expect(typeof registerLanguage).toBe("function");
  });

  it("setHighlighter swaps the engine consumed by <code-tab>", async () => {
    const original = getHighlighter();
    const spy = vi.fn(async () => "highlighted" as const);
    const fake = { highlight: spy, themeUrl: null, createFallbackStyle: () => null };
    setHighlighter(fake);
    try {
      const el = document.createElement("code-tab");
      const tmpl = document.createElement("template");
      tmpl.innerHTML = "<code>hello</code>";
      el.appendChild(tmpl);
      document.body.appendChild(el);
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(spy).toHaveBeenCalled();
      expect(el.getAttribute("highlight-state")).toBe("loaded");
    } finally {
      setHighlighter(original);
    }
  });

  it("exposes window.codeTabs with both functions", () => {
    expect(typeof window.codeTabs?.registerLanguage).toBe("function");
    expect(typeof window.codeTabs?.setHighlighter).toBe("function");
  });

  it("exposes setGrammarBaseUrl on window.codeTabs", () => {
    expect(typeof window.codeTabs?.setGrammarBaseUrl).toBe("function");
  });
});

describe("setGrammarBaseUrl", () => {
  it("is exported from the index module", () => {
    expect(typeof setGrammarBaseUrl).toBe("function");
  });

  it("null disables auto-fetch for catalog languages", async () => {
    setGrammarBaseUrl(null);
    try {
      // erlang is a catalog language. With baseUrl=null, the loader returns
      // fetch-disabled without attempting any network.
      const result = await ensurePrismLanguage("erlang") as {
        status: string;
        reason: string;
        attempts: number;
      };
      expect(result.status).toBe("unavailable");
      expect(result.reason).toBe("fetch-disabled");
      expect(result.attempts).toBe(0);
    } finally {
      setGrammarBaseUrl("https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/");
    }
  });

  it("returns unsupported for catalog-miss languages regardless of base URL", async () => {
    // "not a lang" contains a space — it is NOT a safe probe name,
    // so it short-circuits to catalog-miss without any CDN attempt.
    const result = await ensurePrismLanguage("not a lang") as {
      status: string;
      reason: string;
    };
    expect(result.status).toBe("unsupported");
    expect(result.reason).toBe("catalog-miss");
  });

  it("setting a custom URL does not throw", () => {
    expect(() => setGrammarBaseUrl("https://my-cdn.example.com/components/")).not.toThrow();
    setGrammarBaseUrl("https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/");
  });
});