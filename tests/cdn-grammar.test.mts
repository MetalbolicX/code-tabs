import { afterEach, describe, expect, it, vi } from "vitest";
import { prismAdapter } from "@/highlighting/adapters/prism-adapter.mjs";

describe("global Prism detection (CDN script-tag consumers)", () => {
  afterEach(() => {
    delete (window as { Prism?: unknown }).Prism;
  });

  it("uses window.Prism when present, bypassing the bundled loader", async () => {
    const highlightElement = vi.fn();
    (window as { Prism?: unknown }).Prism = {
      languages: { elixir: {} },
      highlightElement,
    };
    const codeElement = document.createElement("code");
    const root = document.createElement("div").attachShadow({ mode: "open" });
    const outcome = await prismAdapter.highlight({
      language: "elixir",
      codeElement,
      root,
    });
    expect(outcome).toBe("highlighted");
    expect(codeElement.className).toBe("language-elixir");
    expect(highlightElement).toHaveBeenCalledWith(codeElement);
  });

  it("falls back to the bundled loader when window.Prism is absent", async () => {
    delete (window as { Prism?: unknown }).Prism;
    const codeElement = document.createElement("code");
    const root = document.createElement("div").attachShadow({ mode: "open" });
    const outcome = await prismAdapter.highlight({
      language: "squirrel-not-a-language",
      codeElement,
      root,
    });
    expect(outcome).toBe("unsupported");
    expect(codeElement.className).toBe("language-none");
  });
});
