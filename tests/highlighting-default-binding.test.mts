import { describe, expect, it } from "vitest";

describe("default registry binding", () => {
  it("getHighlighter() returns an adapter with prism-tomorrow themeUrl", async () => {
    const { getHighlighter } = await import("@/highlighting/registry.mjs");
    const hl = getHighlighter();
    expect(hl.themeUrl).toContain("prism-tomorrow.min.css");
  });
});
