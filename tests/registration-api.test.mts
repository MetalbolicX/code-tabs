import { describe, expect, it } from "vitest";
import { ensurePrismLanguage, registerPrismGrammar } from "@/utils/prism-language-loader.mjs";
import { registerLanguage } from "@/index.mjs";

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
});
