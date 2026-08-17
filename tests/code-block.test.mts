import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CodeBlock } from "@/components/code-block/code-block.mts";

if (!customElements.get("code-block")) {
  customElements.define("code-block", CodeBlock);
}

// Mock the Prism language loading to avoid CDN fetches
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

describe("CodeBlock", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("tab button rendering", () => {
    it("creates one button per slotted code-tab child", () => {
      /**
       *
       */
      const block = document.createElement("code-block");
      /**
       *
       */
      const tabA = document.createElement("code-tab");
      tabA.setAttribute("data-label", "JavaScript");
      /**
       *
       */
      const tabB = document.createElement("code-tab");
      tabB.setAttribute("data-label", "TypeScript");

      document.body.appendChild(block);
      block.appendChild(tabA);
      block.appendChild(tabB);
      block.connectedCallback();

      /**
       *
       */
      const buttons = block.shadowRoot?.querySelectorAll(".code-block__tablist button");
      expect(buttons?.length).toBe(2);
    });

    it("uses data-label attribute as button text", () => {
      /**
       *
       */
      const block = document.createElement("code-block");
      /**
       *
       */
      const tab = document.createElement("code-tab");
      tab.setAttribute("data-label", "Python");

      document.body.appendChild(block);
      block.appendChild(tab);
      block.connectedCallback();

      /**
       *
       */
      const button = block.shadowRoot?.querySelector(".code-block__tablist button");
      expect(button?.textContent).toBe("Python");
    });
  });

  describe("initial active tab state", () => {
    it("sets aria-selected=true and tabindex=0 on the first tab button initially", () => {
      /**
       *
       */
      const block = document.createElement("code-block");
      /**
       *
       */
      const tabA = document.createElement("code-tab");
      tabA.setAttribute("data-label", "A");
      /**
       *
       */
      const tabB = document.createElement("code-tab");
      tabB.setAttribute("data-label", "B");

      document.body.appendChild(block);
      block.appendChild(tabA);
      block.appendChild(tabB);
      block.connectedCallback();

      /**
       *
       */
      const buttons = block.shadowRoot?.querySelectorAll(".code-block__tablist button");
      expect(buttons?.[0]?.getAttribute("aria-selected")).toBe("true");
      expect(buttons?.[0]?.getAttribute("tabindex")).toBe("0");
      expect(buttons?.[1]?.getAttribute("aria-selected")).toBe("false");
      expect(buttons?.[1]?.getAttribute("tabindex")).toBe("-1");
    });

    it("hides the second tab panel and shows the first initially", () => {
      /**
       *
       */
      const block = document.createElement("code-block");
      /**
       *
       */
      const tabA = document.createElement("code-tab");
      tabA.setAttribute("data-label", "A");
      /**
       *
       */
      const tabB = document.createElement("code-tab");
      tabB.setAttribute("data-label", "B");

      document.body.appendChild(block);
      block.appendChild(tabA);
      block.appendChild(tabB);
      block.connectedCallback();

      expect(tabA.hidden).toBe(false);
      expect(tabA.style.display).toBe("block");
      expect(tabB.hidden).toBe(true);
      expect(tabB.style.display).toBe("none");
    });
  });

  describe("tab click activation", () => {
    it("activates the clicked tab and deactivates the previous", () => {
      /**
       *
       */
      const block = document.createElement("code-block");
      /**
       *
       */
      const tabA = document.createElement("code-tab");
      tabA.setAttribute("data-label", "A");
      /**
       *
       */
      const tabB = document.createElement("code-tab");
      tabB.setAttribute("data-label", "B");

      document.body.appendChild(block);
      block.appendChild(tabA);
      block.appendChild(tabB);
      block.connectedCallback();

      /**
       *
       */
      const buttons = block.shadowRoot?.querySelectorAll(".code-block__tablist button");
      (buttons?.[1] as HTMLButtonElement)?.click();

      expect(buttons?.[0]?.getAttribute("aria-selected")).toBe("false");
      expect(buttons?.[1]?.getAttribute("aria-selected")).toBe("true");
      expect(tabA.hidden).toBe(true);
      expect(tabB.hidden).toBe(false);
    });
  });

  describe("keyboard navigation", () => {
    it("ArrowRight moves focus to the next tab", () => {
      /**
       *
       */
      const block = document.createElement("code-block");
      /**
       *
       */
      const tabA = document.createElement("code-tab");
      tabA.setAttribute("data-label", "A");
      /**
       *
       */
      const tabB = document.createElement("code-tab");
      tabB.setAttribute("data-label", "B");

      document.body.appendChild(block);
      block.appendChild(tabA);
      block.appendChild(tabB);
      block.connectedCallback();

      /**
       *
       */
      const tabList = block.shadowRoot?.querySelector(".code-block__tablist")!;

      tabList.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" }));

      /**
       *
       */
      const buttons = block.shadowRoot?.querySelectorAll(".code-block__tablist button");
      expect(buttons?.[1]?.getAttribute("aria-selected")).toBe("true");
    });

    it("ArrowLeft moves focus to the previous tab", () => {
      /**
       *
       */
      const block = document.createElement("code-block");
      /**
       *
       */
      const tabA = document.createElement("code-tab");
      tabA.setAttribute("data-label", "A");
      /**
       *
       */
      const tabB = document.createElement("code-tab");
      tabB.setAttribute("data-label", "B");

      document.body.appendChild(block);
      block.appendChild(tabA);
      block.appendChild(tabB);
      block.connectedCallback();

      // First move to tab B
      /**
       *
       */
      const tabList = block.shadowRoot?.querySelector(".code-block__tablist")!;
      tabList.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" }));

      // Then move back with ArrowLeft
      tabList.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "ArrowLeft" }));

      /**
       *
       */
      const buttons = block.shadowRoot?.querySelectorAll(".code-block__tablist button");
      expect(buttons?.[0]?.getAttribute("aria-selected")).toBe("true");
    });

    it("ArrowRight wraps around to the first tab", () => {
      /**
       *
       */
      const block = document.createElement("code-block");
      /**
       *
       */
      const tabA = document.createElement("code-tab");
      tabA.setAttribute("data-label", "A");
      /**
       *
       */
      const tabB = document.createElement("code-tab");
      tabB.setAttribute("data-label", "B");

      document.body.appendChild(block);
      block.appendChild(tabA);
      block.appendChild(tabB);
      block.connectedCallback();

      /**
       *
       */
      const tabList = block.shadowRoot?.querySelector(".code-block__tablist")!;

      // Move to tab B, then wrap to tab A with ArrowRight
      tabList.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" }));
      tabList.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" }));

      /**
       *
       */
      const buttons = block.shadowRoot?.querySelectorAll(".code-block__tablist button");
      expect(buttons?.[0]?.getAttribute("aria-selected")).toBe("true");
      expect(buttons?.[1]?.getAttribute("aria-selected")).toBe("false");
    });

    it("ArrowLeft wraps around to the last tab", () => {
      /**
       *
       */
      const block = document.createElement("code-block");
      /**
       *
       */
      const tabA = document.createElement("code-tab");
      tabA.setAttribute("data-label", "A");
      /**
       *
       */
      const tabB = document.createElement("code-tab");
      tabB.setAttribute("data-label", "B");

      document.body.appendChild(block);
      block.appendChild(tabA);
      block.appendChild(tabB);
      block.connectedCallback();

      /**
       *
       */
      const tabList = block.shadowRoot?.querySelector(".code-block__tablist")!;

      // ArrowLeft from first tab wraps to last
      tabList.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "ArrowLeft" }));

      /**
       *
       */
      const buttons = block.shadowRoot?.querySelectorAll(".code-block__tablist button");
      expect(buttons?.[1]?.getAttribute("aria-selected")).toBe("true");
      expect(buttons?.[0]?.getAttribute("aria-selected")).toBe("false");
    });
  });

  describe("disabled attribute propagation", () => {
    it("propagates disabled to all tab buttons", () => {
      /**
       *
       */
      const block = document.createElement("code-block");
      /**
       *
       */
      const tabA = document.createElement("code-tab");
      tabA.setAttribute("data-label", "A");
      /**
       *
       */
      const tabB = document.createElement("code-tab");
      tabB.setAttribute("data-label", "B");

      document.body.appendChild(block);
      block.appendChild(tabA);
      block.appendChild(tabB);
      block.connectedCallback();

      block.setAttribute("disabled", "");

      /**
       *
       */
      const buttons = block.shadowRoot?.querySelectorAll(".code-block__tablist button");
      expect(buttons?.[0]?.disabled).toBe(true);
      expect(buttons?.[0]?.getAttribute("aria-disabled")).toBe("true");
      expect(buttons?.[1]?.disabled).toBe(true);
      expect(buttons?.[1]?.getAttribute("aria-disabled")).toBe("true");
    });

    it("propagates disabled to all child code-tab elements", () => {
      /**
       *
       */
      const block = document.createElement("code-block");
      /**
       *
       */
      const tabA = document.createElement("code-tab");
      tabA.setAttribute("data-label", "A");
      /**
       *
       */
      const tabB = document.createElement("code-tab");
      tabB.setAttribute("data-label", "B");

      document.body.appendChild(block);
      block.appendChild(tabA);
      block.appendChild(tabB);
      block.connectedCallback();

      block.setAttribute("disabled", "");

      expect(tabA.hasAttribute("disabled")).toBe(true);
      expect(tabA.getAttribute("aria-disabled")).toBe("true");
      expect(tabB.hasAttribute("disabled")).toBe(true);
      expect(tabB.getAttribute("aria-disabled")).toBe("true");
    });
  });
});
