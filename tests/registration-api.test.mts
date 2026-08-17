import { describe, expect, it } from "vitest";
import { ensurePrismLanguage, registerPrismGrammar } from "@/utils/prism-language-loader.mjs";

describe("registerLanguage", () => {
  it("makes a previously unsupported language loadable", async () => {
    registerPrismGrammar("elixir", () => import("prismjs/components/prism-elixir.min.js"));
    expect(await ensurePrismLanguage("elixir")).toBe("loaded");
  });
});
