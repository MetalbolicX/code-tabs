import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CodeTab } from "@/components/code-tab/code-tab.mts";

if (!customElements.get("code-tab")) {
  customElements.define("code-tab", CodeTab);
}

// Mock the Prism language loading to avoid CDN fetches in tests
vi.mock("@/utils/prism-language-loader.mts", async () => {
  /**
   *
   */
  const actual = await vi.importActual("@/utils/prism-language-loader.mts");
  return {
    ...actual,
    ensurePrismLanguage: vi.fn().mockResolvedValue("unsupported"),
  };
});

describe("CodeTab", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("shadow DOM rendering", () => {
    it("creates an open shadow root", () => {
      /**
       *
       */
      const tab = new CodeTab();
      expect(tab.shadowRoot).not.toBeNull();
      expect(tab.shadowRoot?.mode).toBe("open");
    });

    it("renders a copy button in the shadow DOM after connectedCallback", () => {
      /**
       *
       */
      const tab = new CodeTab();
      /**
       *
       */
      const template = document.createElement("template");
      template.innerHTML = "<code>console.log('hello')</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);
      tab.connectedCallback();

      /**
       *
       */
      const copyButton = tab.shadowRoot?.querySelector(".code-snippet__copy");
      expect(copyButton).not.toBeNull();
      expect(copyButton?.tagName).toBe("BUTTON");
    });
  });

  describe("copy flow", () => {
    it("calls navigator.clipboard.writeText with the encoded code content", async () => {
      /**
       *
       */
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText },
      });

      /**
       *
       */
      const tab = new CodeTab();
      /**
       *
       */
      const template = document.createElement("template");
      template.innerHTML = "<code>console.log('test')</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);
      tab.connectedCallback();

      /**
       *
       */
      const copyButton = tab.shadowRoot?.querySelector(".code-snippet__copy")!;
      copyButton?.click();

      await Promise.resolve();
      // extractCodeContent returns innerHTML, so the code stored includes the <code> wrapper
      expect(writeText).toHaveBeenCalledWith("<code>console.log('test')</code>");
    });

    it("sets feedback tooltip immediately on copy click", async () => {
      /**
       *
       */
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText },
      });

      /**
       *
       */
      const tab = new CodeTab();
      /**
       *
       */
      const template = document.createElement("template");
      template.innerHTML = "<code>test code</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);
      tab.connectedCallback();

      /**
       *
       */
      const copyButton = tab.shadowRoot?.querySelector(".code-snippet__copy")!;
      copyButton?.click();

      await Promise.resolve();
      expect(copyButton?.getAttribute("data-tooltip")).toBe("Copied");
    });

    it("restores the default tooltip after 1200ms", async () => {
      /**
       *
       */
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText },
      });

      /**
       *
       */
      const tab = new CodeTab();
      /**
       *
       */
      const template = document.createElement("template");
      template.innerHTML = "<code>test code</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);
      tab.connectedCallback();

      /**
       *
       */
      const copyButton = tab.shadowRoot?.querySelector(".code-snippet__copy")!;
      copyButton?.click();

      await Promise.resolve();
      expect(copyButton?.getAttribute("data-tooltip")).toBe("Copied");

      vi.advanceTimersByTime(1200);
      await Promise.resolve();

      expect(copyButton?.getAttribute("data-tooltip")).toBe("Copy to clipboard");
    });
  });

  describe("disabled attribute propagation", () => {
    it("disables the copy button when disabled attribute is present", () => {
      /**
       *
       */
      const tab = new CodeTab();
      /**
       *
       */
      const template = document.createElement("template");
      template.innerHTML = "<code>test</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);
      tab.connectedCallback();

      tab.setAttribute("disabled", "");

      /**
       *
       */
      const copyButton = tab.shadowRoot?.querySelector(".code-snippet__copy")!;
      expect(copyButton?.disabled).toBe(true);
      expect(copyButton?.getAttribute("aria-disabled")).toBe("true");
    });

    it("enables the copy button when disabled attribute is removed", () => {
      /**
       *
       */
      const tab = new CodeTab();
      /**
       *
       */
      const template = document.createElement("template");
      template.innerHTML = "<code>test</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);
      tab.connectedCallback();

      tab.setAttribute("disabled", "");
      tab.removeAttribute("disabled");

      /**
       *
       */
      const copyButton = tab.shadowRoot?.querySelector(".code-snippet__copy")!;
      expect(copyButton?.disabled).toBe(false);
      expect(copyButton?.getAttribute("aria-disabled")).toBe("false");
    });
  });

  describe("code content", () => {
    it("extracts code content from a slotted template element", () => {
      /**
       *
       */
      const tab = new CodeTab();
      /**
       *
       */
      const template = document.createElement("template");
      template.innerHTML = "<code>const x = 1;</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);
      tab.connectedCallback();

      /**
       *
       */
      const codeElement = tab.shadowRoot?.querySelector("code");
      // extractCodeContent returns innerHTML which includes the <code> tags
      expect(codeElement?.textContent).toBe("<code>const x = 1;</code>");
    });

    it("reflects code content inside the shadow code element", () => {
      /**
       *
       */
      const tab = new CodeTab();
      /**
       *
       */
      const template = document.createElement("template");
      template.innerHTML = "<code>function hello() {}</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);
      tab.connectedCallback();

      /**
       *
       */
      const codeEl = tab.shadowRoot?.querySelector("code");
      expect(codeEl?.textContent?.trim()).toBe("<code>function hello() {}</code>");
    });
  });
});
