import { describe, expect, it, vi } from "vitest";
import { ensurePrismLanguage, registerPrismGrammar } from "@/utils/prism-language-loader.mjs";
import { registerLanguage, getHighlighter, setHighlighter } from "@/index.mjs";

describe("registerLanguage", () => {
  it("makes a previously unsupported language loadable", async () => {
    registerPrismGrammar("elixir", () => import("prismjs/components/prism-elixir.min.js"));
    expect(await ensurePrismLanguage("elixir")).toBe("loaded");
  });

  it("recovers a language previously cached as unsupported", async () => {
    // "squirrel" is a real Prism language with no dependencies, not in the static map.
    expect(await ensurePrismLanguage("squirrel")).toBe("unsupported");
    registerPrismGrammar("squirrel", () => import("prismjs/components/prism-squirrel.min.js"));
    expect(await ensurePrismLanguage("squirrel")).toBe("loaded");
  });

  it("exports registerLanguage and routes it to the Prism adapter", async () => {
    expect(typeof registerLanguage).toBe("function");
    registerLanguage("erlang", () => import("prismjs/components/prism-erlang.min.js"));
    expect(await ensurePrismLanguage("erlang")).toBe("loaded");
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
});
