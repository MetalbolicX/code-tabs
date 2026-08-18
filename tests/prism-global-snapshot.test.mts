import { describe, expect, it, vi } from "vitest";

const fakeConsumerPrism = vi.hoisted(() => {
  const fake = {
    highlightAllUnder: () => {},
    languages: {} as Record<string, unknown>,
  };
  (globalThis as { Prism?: unknown }).Prism = fake;
  return fake;
});

// Import order in this file is load-bearing: the adapter import must pull
// in the snapshot module before prismjs evaluates.
import { prismAdapter } from "@/highlighting/adapters/prism-adapter.mjs";
import { readPrismGlobalSnapshot } from "@/highlighting/prism-global-snapshot.mjs";

describe("prism global snapshot (clobber protection)", () => {
  it("captures the consumer global before prismjs clobbers it", () => {
    expect(readPrismGlobalSnapshot()).toBe(fakeConsumerPrism);
  });

  it("restores the consumer global on window.Prism after module load", () => {
    expect((globalThis as { Prism?: unknown }).Prism).toBe(fakeConsumerPrism);
  });

  it("adapter highlight() uses the snapshot instance", async () => {
    fakeConsumerPrism.languages.elixir = {};
    const codeElement = document.createElement("code");
    const root = document.createElement("div").attachShadow({ mode: "open" });
    const outcome = await prismAdapter.highlight({
      codeElement,
      language: "elixir",
      root,
    });
    expect(outcome).toBe("highlighted");
  });
});
