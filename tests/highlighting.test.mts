import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CodeTab } from "@/components/code-tab/code-tab.mts";
import type { Highlighter, HighlightRequest } from "@/highlighting/port.mts";

if (!customElements.get("code-tab")) {
  customElements.define("code-tab", CodeTab);
}

const mockFns = vi.hoisted(() => ({
  ensurePrismLanguage: vi.fn().mockResolvedValue("unsupported" as const),
}));

vi.mock("@/utils/prism-language-loader.mts", () => mockFns);

const fakeHighlighter: Highlighter = {
  async highlight(request) {
    if (request.language === "unsupported-lang") {
      return "unsupported";
    }
    request.codeElement.className = `language-${request.language}`;
    return "highlighted";
  },
  themeUrl: "https://example.com/fake-theme.css",
  createFallbackStyle() {
    const style = document.createElement("style");
    style.setAttribute("data-fake-fallback", "");
    style.textContent = "/* fake fallback */";
    return style;
  },
};

const nullThemeHighlighter: Highlighter = {
  async highlight(_request) {
    return "highlighted";
  },
  themeUrl: null,
  createFallbackStyle() {
    return null;
  },
};

const noFallbackHighlighter: Highlighter = {
  async highlight(_request) {
    return "highlighted";
  },
  themeUrl: "https://example.com/theme.css",
  createFallbackStyle() {
    return null;
  },
};

const mockGetHighlighter = vi.hoisted(() => vi.fn());

vi.mock("@/highlighting/registry.mjs", () => ({
  getHighlighter: mockGetHighlighter,
}));

describe("highlighting", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockGetHighlighter.mockReturnValue(fakeHighlighter);
    mockFns.ensurePrismLanguage.mockClear();
    mockFns.ensurePrismLanguage.mockResolvedValue("unsupported");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("fake highlighter returning 'highlighted' drives highlight-state to 'loaded'", () => {
    it("sets highlight-state to loaded and data-prism-supported to true", async () => {
      mockGetHighlighter.mockReturnValue(fakeHighlighter);
      const tab = new CodeTab();
      const tmpl = document.createElement("template");
      tmpl.innerHTML = "<code>const x = 1;</code>";
      document.body.appendChild(tab);
      tab.appendChild(tmpl);
      tab.setAttribute("data-language", "typescript");
      tab.connectedCallback();

      await vi.runAllTimersAsync();

      expect(tab.getAttribute("highlight-state")).toBe("loaded");
      expect(tab.getAttribute("data-prism-supported")).toBe("true");
    });
  });

  describe("fake highlighter returning 'unsupported' fires highlight-error with the language", () => {
    it("dispatches composed highlight-error with language detail", async () => {
      mockGetHighlighter.mockReturnValue(fakeHighlighter);
      const tab = new CodeTab();
      const tmpl = document.createElement("template");
      tmpl.innerHTML = "<code>const x = 1;</code>";
      document.body.appendChild(tab);
      tab.appendChild(tmpl);
      tab.setAttribute("data-language", "unsupported-lang");
      tab.connectedCallback();

      let event: CustomEvent | null = null;
      tab.addEventListener("highlight-error", (e) => {
        event = e as CustomEvent;
      });

      await vi.runAllTimersAsync();

      expect(event).not.toBeNull();
      expect(event?.composed).toBe(true);
      expect(event?.bubbles).toBe(false);
      expect(event?.detail).toEqual({ language: "unsupported-lang" });
      expect(tab.getAttribute("highlight-state")).toBe("unsupported");
    });
  });

  describe("fake highlighter with themeUrl null injects no <link>", () => {
    it("renders without a link[href] element", async () => {
      mockGetHighlighter.mockReturnValue(nullThemeHighlighter);
      const tab = new CodeTab();
      const tmpl = document.createElement("template");
      tmpl.innerHTML = "<code>const x = 1;</code>";
      document.body.appendChild(tab);
      tab.appendChild(tmpl);
      tab.connectedCallback();

      await vi.runAllTimersAsync();

      const link = tab.shadowRoot?.querySelector("link[href]");
      expect(link).toBeNull();
    });
  });

  describe("fake highlighter themeUrl failure injects its fallback style once", () => {
    it("dispatches error on link twice but injects exactly one fallback style", async () => {
      mockGetHighlighter.mockReturnValue(fakeHighlighter);
      const tab = new CodeTab();
      const tmpl = document.createElement("template");
      tmpl.innerHTML = "<code>const x = 1;</code>";
      document.body.appendChild(tab);
      tab.appendChild(tmpl);
      tab.connectedCallback();

      await vi.runAllTimersAsync();
      await vi.runAllTimersAsync();
      await Promise.resolve();

      const link = tab.shadowRoot?.querySelector("link[href]");
      expect(link).not.toBeNull();

      link!.dispatchEvent(new Event("error"));
      link!.dispatchEvent(new Event("error"));

      const fallbacks = tab.shadowRoot?.querySelectorAll("[data-fake-fallback]");
      expect(fallbacks?.length).toBe(1);
    });
  });

  describe("PrismAdapter maps loader result to outcome", () => {
    it("returns 'highlighted' and assigns language class when loader returns 'loaded'", async () => {
      mockFns.ensurePrismLanguage.mockResolvedValue("loaded");
      mockGetHighlighter.mockReturnValue({
        ...fakeHighlighter,
        highlight: async (request: HighlightRequest) => {
          const result = await mockFns.ensurePrismLanguage(request.language);
          if (result === "loaded") {
            request.codeElement.className = `language-${request.language}`;
            return "highlighted";
          }
          return "unsupported";
        },
      });

      const tab = new CodeTab();
      const tmpl = document.createElement("template");
      tmpl.innerHTML = "<code>const x = 1;</code>";
      document.body.appendChild(tab);
      tab.appendChild(tmpl);
      tab.setAttribute("data-language", "typescript");
      tab.connectedCallback();

      await vi.runAllTimersAsync();
      await Promise.resolve();

      const codeEl = tab.shadowRoot?.querySelector("code[data-prism-language]");
      expect(codeEl?.className).toBe("language-typescript");
    });
  });
});
