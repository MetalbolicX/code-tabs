import { describe, expect, it } from "vitest";

import { encodeHtml } from "@/utils/encode.mts";
import { extractCodeContent } from "@/utils/parse-code-content.mts";
import { ensurePrismLanguage } from "@/utils/prism-language-loader.mts";

describe("encodeHtml", () => {
  it("encodes a simple string with decimal HTML entities", () => {
    /**
     *
     */
    const result = encodeHtml("ABC");
    expect(result).toBe("&#65;&#66;&#67;");
  });

  it("encodes less-than and greater-than characters", () => {
    /**
     *
     */
    const result = encodeHtml("<script>");
    // Each character is encoded individually:
    // < -> &#60;, s -> &#115;, c -> &#99;, r -> &#114;, i -> &#105;, p -> &#112;, t -> &#116;, > -> &#62;
    expect(result).toBe("&#60;&#115;&#99;&#114;&#105;&#112;&#116;&#62;");
  });

  it("encodes a checkmark character", () => {
    /**
     *
     */
    const result = encodeHtml("✓");
    expect(result).toBe("&#10003;");
  });

  it("returns an empty string for empty input", () => {
    expect(encodeHtml("")).toBe("");
  });
});

describe("extractCodeContent", () => {
  it("extracts innerHTML from a template child element", () => {
    /**
     *
     */
    const container = document.createElement("div");
    /**
     *
     */
    const template = document.createElement("template");
    template.innerHTML = "<p>Hello, world!</p>";
    container.appendChild(template);

    /**
     *
     */
    const result = extractCodeContent(container);
    expect(result).toBe("<p>Hello, world!</p>");
  });

  it("returns empty string when no template exists", () => {
    /**
     *
     */
    const container = document.createElement("div");
    /**
     *
     */
    const result = extractCodeContent(container);
    expect(result).toBe("");
  });

  it("trims whitespace from extracted content", () => {
    /**
     *
     */
    const container = document.createElement("div");
    /**
     *
     */
    const template = document.createElement("template");
    template.innerHTML = "  <code>const x = 1;</code>  ";
    container.appendChild(template);

    /**
     *
     */
    const result = extractCodeContent(container);
    expect(result).toBe("<code>const x = 1;</code>");
  });

  it("dedents multi-line content by common leading whitespace", () => {
    /**
     *
     */
    const container = document.createElement("div");
    /**
     *
     */
    const template = document.createElement("template");
    template.innerHTML = `
      function hello() {
        console.log("test");
      }
    `;
    container.appendChild(template);

    /**
     *
     */
    const result = extractCodeContent(container);
    expect(result).toContain("function hello()");
    expect(result).toContain("console.log(\"test\");");
  });
});

describe("ensurePrismLanguage", () => {
  it("returns \"unsupported\" for a language that does not exist", async () => {
    /**
     *
     */
    const result = await ensurePrismLanguage("definitely-not-a-language") as { status: string };
    expect(result.status).toBe("unsupported");
  });

  it("does not throw for an unsupported language", async () => {
    await expect(
      ensurePrismLanguage("nonexistent-lang-12345"),
    ).resolves.toMatchObject({ status: "unsupported" });
  });

  it('returns "loaded" for typescript (static grammar import map)', async () => {
    /**
     * With a static import map (replacing import.meta.glob), the typescript
     * grammar loader is a plain () => import("prismjs/components/prism-typescript.min.js")
     * function — testable under Vitest without a Vite runtime.
     */
    const result = await ensurePrismLanguage("typescript") as { status: string };
    expect(result.status).toBe("loaded");
  });
});
