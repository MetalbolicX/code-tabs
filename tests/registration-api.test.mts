import { describe, expect, it, vi, afterEach } from "vitest";
import { ensurePrismLanguage, registerPrismGrammar, setGrammarBaseUrl } from "@/utils/prism-language-loader.mjs";
import { registerLanguage, getHighlighter, setHighlighter } from "@/index.mjs";
import Prism from "prismjs";

const _prism = Prism as unknown as { languages: Record<string, unknown> };

describe("registerLanguage", () => {
  afterEach(() => {
    // Clean up languages registered by tests so they don't pollute later tests
    delete _prism.languages.elixir;
    delete _prism.languages.squirrel;
    delete _prism.languages.erlang;
  });

  it("makes a previously unsupported language loadable", async () => {
    registerPrismGrammar("elixir", () => import("prismjs/components/prism-elixir.min.js"));
    const result = await ensurePrismLanguage("elixir") as { status: string };
    expect(result.status).toBe("loaded");
  });

  it("recovers a language previously cached as unsupported", async () => {
    // "squirrel" is a real Prism language with no dependencies, not in the static map.
    const first = await ensurePrismLanguage("squirrel") as { status: string; reason: string };
    expect(first.status).toBe("unsupported");
    expect(first.reason).toBe("catalog-miss");
    registerPrismGrammar("squirrel", () => import("prismjs/components/prism-squirrel.min.js"));
    const second = await ensurePrismLanguage("squirrel") as { status: string };
    expect(second.status).toBe("loaded");
  });

  it("exports registerLanguage and routes it to the Prism adapter", async () => {
    expect(typeof registerLanguage).toBe("function");
    registerLanguage("erlang", () => import("prismjs/components/prism-erlang.min.js"));
    const result = await ensurePrismLanguage("erlang") as { status: string };
    expect(result.status).toBe("loaded");
  });

  it("setHighlighter swaps the engine consumed by <code-tab>", async () => {
    const original = getHighlighter();
    const spy = vi.fn(async () => "highlighted" as const);
    const fake = { highlight: spy, themeUrl: null, createFallbackStyle: () => null };
    setHighlighter(fake);
    try {
      const el = document.createElement("code-tab");
      // minimal inline template child, pattern copied from tests/code-tab.test.mts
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

  it("null disables auto-fetch", async () => {
    setGrammarBaseUrl(null);
    try {
      const result = await ensurePrismLanguage("erlang") as {
        status: string;
        reason: string;
        attempts: number;
      };
      // erlang is a catalog language; with CDN disabled it returns fetch-disabled
      expect(result.status).toBe("unavailable");
      expect(result.reason).toBe("fetch-disabled");
      expect(result.attempts).toBe(0);
    } finally {
      setGrammarBaseUrl("https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/");
    }
  });

  it("setting a custom URL does not throw", () => {
    expect(() => setGrammarBaseUrl("https://my-cdn.example.com/components/")).not.toThrow();
    setGrammarBaseUrl("https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/");
  });
});
