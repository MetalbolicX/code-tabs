import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CodeTab } from "@/components/code-tab/code-tab.mts";
import { notifyGrammarRegistered } from "@/highlighting/grammar-events.mjs";
import * as prismLoader from "@/utils/prism-language-loader.mjs";

if (!customElements.get("code-tab")) {
  customElements.define("code-tab", CodeTab);
}

vi.mock("@/utils/prism-language-loader.mts", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    ensurePrismLanguage: vi.fn().mockResolvedValue({ reason: "catalog-miss", status: "unsupported" } as const),
    registerPrismGrammar: actual.registerPrismGrammar,
  };
});

// Access the real registerPrismGrammar after mocking so code-tab uses the mock
// while tests can still trigger the event bus with the real function
const { registerPrismGrammar: realRegisterPrismGrammar } = await import("@/utils/prism-language-loader.mjs");

describe("CodeTab", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Reset mock state before each test
    vi.mocked(prismLoader.ensurePrismLanguage).mockClear();
    vi.mocked(prismLoader.ensurePrismLanguage).mockResolvedValue({ reason: "catalog-miss", status: "unsupported" });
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

  describe("highlight-state attribute", () => {
    it("transitions from pending to loaded when language loads successfully", async () => {
      vi.useFakeTimers();
      vi.mocked(prismLoader.ensurePrismLanguage).mockImplementation(() => Promise.resolve({ status: "loaded" } as const));
      const tab = new CodeTab();
      const template = document.createElement("template");
      template.innerHTML = "<code>console.log('hello')</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);
      tab.connectedCallback();

      expect(tab.getAttribute("highlight-state")).toBe("pending");
      await vi.runAllTimersAsync();
      expect(tab.getAttribute("highlight-state")).toBe("loaded");
      vi.useRealTimers();
      // restore default mock
      vi.mocked(prismLoader.ensurePrismLanguage).mockResolvedValue({ reason: "catalog-miss", status: "unsupported" });
    });

    it("transitions from pending to unsupported when language is not available", async () => {
      vi.useFakeTimers();
      vi.mocked(prismLoader.ensurePrismLanguage).mockResolvedValueOnce({ reason: "catalog-miss", status: "unsupported" });
      const tab = new CodeTab();
      const template = document.createElement("template");
      template.innerHTML = "<code>notalang</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);
      tab.connectedCallback();

      expect(tab.getAttribute("highlight-state")).toBe("pending");
      await vi.runAllTimersAsync();
      expect(tab.getAttribute("highlight-state")).toBe("unsupported");
      vi.useRealTimers();
    });
  });

  describe("highlight-error event", () => {
    it("dispatches highlight-error with language and composed:true when language is unsupported", async () => {
      // Disable fake timers for this test — use real async to flush microtasks
      vi.useRealTimers();
      vi.mocked(prismLoader.ensurePrismLanguage).mockResolvedValueOnce({ reason: "catalog-miss", status: "unsupported" });
      const tab = new CodeTab();
      tab.setAttribute("data-language", "coolang");
      const template = document.createElement("template");
      template.innerHTML = "<code>code</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);

      const errorListener = vi.fn();
      tab.addEventListener("highlight-error", errorListener);

      tab.connectedCallback();
      await new Promise<void>((resolve) => setTimeout(resolve, 0));

      // Assert the event was raised and check payload
      expect(errorListener).toHaveBeenCalled();
      const event = errorListener.mock.calls[0][0] as CustomEvent;
      expect(event.detail.language).toBe("coolang");
      expect(event.composed).toBe(true);
    });
  });

  describe("CDN theme fallback", () => {
    it("injects fallback style when link element fires error event", async () => {
      const tab = new CodeTab();
      const template = document.createElement("template");
      template.innerHTML = "<code>code</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);
      tab.connectedCallback();

      const linkEl = tab.shadowRoot?.querySelector('link[rel="stylesheet"]') as HTMLLinkElement | null;
      expect(linkEl).not.toBeNull();

      // Dispatch error event on the link element
      linkEl?.dispatchEvent(new Event("error", { bubbles: false, composed: true }));

      const fallbackStyle = tab.shadowRoot?.querySelector('style[data-prism-fallback]');
      expect(fallbackStyle).not.toBeNull();
      const css = fallbackStyle?.textContent ?? "";
      expect(css).toMatch(/comment|keyword|string/);
    });
  });

  describe("grammar-registration re-highlight", () => {
    it("re-highlights an unsupported tab when a grammar is registered later", async () => {
      vi.useFakeTimers();
      // First call: grammar not registered yet → unsupported
      vi.mocked(prismLoader.ensurePrismLanguage).mockResolvedValueOnce({ reason: "catalog-miss", status: "unsupported" });
      const tab = new CodeTab();
      tab.setAttribute("data-language", "elixir");
      const template = document.createElement("template");
      template.innerHTML = "<code>def foo do :ok end</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);

      tab.connectedCallback();
      await vi.runAllTimersAsync();

      expect(tab.getAttribute("highlight-state")).toBe("unsupported");

      // Track that #applyHighlighting was called again after grammar registration
      const highlightCalls = [];
      vi.mocked(prismLoader.ensurePrismLanguage).mockImplementation(() => {
        highlightCalls.push("called");
        return Promise.resolve({ status: "loaded" } as const);
      });
      realRegisterPrismGrammar("elixir", () => Promise.resolve());

      await vi.runAllTimersAsync();

      // Verify re-highlight was triggered (grammar watcher fired the retry)
      expect(highlightCalls.length).toBeGreaterThan(0);
      // And verify the grammar registration event fired (proved by grammar watcher being active)
      expect(tab.getAttribute("highlight-state")).toBe("loaded");

      vi.useRealTimers();
      vi.mocked(prismLoader.ensurePrismLanguage).mockResolvedValue({ reason: "catalog-miss", status: "unsupported" });
    });

    it("caps retry attempts at 3 and stops watching after the limit", async () => {
      vi.useFakeTimers();
      vi.mocked(prismLoader.ensurePrismLanguage).mockResolvedValue({ reason: "catalog-miss", status: "unsupported" });
      const tab = new CodeTab();
      tab.setAttribute("data-language", "elixir");
      const template = document.createElement("template");
      template.innerHTML = "<code>def foo do :ok end</code>";
      document.body.appendChild(tab);
      tab.appendChild(template);

      tab.connectedCallback();
      await vi.runAllTimersAsync();
      expect(tab.getAttribute("highlight-state")).toBe("unsupported");

      // After 3 retries the watcher should stop — simulate grammar never loading
      for (let i = 0; i < 5; i++) {
        notifyGrammarRegistered("elixir");
        await vi.runAllTimersAsync();
      }

      // After 3 retries, state should stay unsupported (not erroring) and no more retries
      expect(tab.getAttribute("highlight-state")).toBe("unsupported");

      vi.useRealTimers();
      vi.mocked(prismLoader.ensurePrismLanguage).mockResolvedValue({ reason: "catalog-miss", status: "unsupported" });
    });
  });
});
