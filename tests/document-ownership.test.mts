import { describe, expect, it, vi } from "vitest";
import { Window } from "happy-dom";

import { CodeBlock } from "@/components/code-block/code-block.mts";
import { CodeTab } from "@/components/code-tab/code-tab.mts";
import {
  attachShadowRoot,
  renderShadowTemplate,
} from "@/components/shared/shadow-template.mts";

// Register the custom elements globally
if (!customElements.get("code-block")) {
  customElements.define("code-block", CodeBlock);
}
if (!customElements.get("code-tab")) {
  customElements.define("code-tab", CodeTab);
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

describe("document ownership", () => {
  describe("tab button ownerDocument", () => {
    it("tab buttons share the same ownerDocument as the block (primary document)", () => {
      /**
       *
       */
      const block = document.createElement("code-block");
      /**
       *
       */
      const tab = document.createElement("code-tab");
      tab.setAttribute("data-label", "Test");

      document.body.appendChild(block);
      block.appendChild(tab);
      block.connectedCallback();

      /**
       *
       */
      const button = block.shadowRoot?.querySelector(".code-block__tablist button");
      expect(button).toBeDefined();
      expect(button?.ownerDocument).toBe(block.ownerDocument);
      expect(button?.ownerDocument).toBe(document);
    });

    it("secondary document: block.ownerDocument is the secondary document", () => {
      // Create a secondary window (same-origin iframe simulation)
      const secondaryWindow = new Window();
      const secondaryDoc = secondaryWindow.document;

      // Register the custom element class in the secondary window's registry
      if (!secondaryDoc.defaultView?.customElements.get("code-block")) {
        secondaryDoc.defaultView?.customElements.define("code-block", CodeBlock);
      }

      // Create the component in the secondary document
      const block = secondaryDoc.createElement("code-block") as CodeBlock;
      expect(block.ownerDocument).toBe(secondaryDoc);
      expect(block.ownerDocument).not.toBe(document);
    });

    it("tab buttons are owned by the correct ownerDocument (secondary window)", () => {
      // This test validates that #createTabButtons uses this.ownerDocument,
      // not the global document. The proof: when a block is created in a
      // secondary document, its internal buttons must have the secondary
      // document as owner, not the global document.
      const secondaryWindow = new Window();
      const secondaryDoc = secondaryWindow.document;

      if (!secondaryDoc.defaultView?.customElements.get("code-block")) {
        secondaryDoc.defaultView?.customElements.define("code-block", CodeBlock);
      }

      const block = secondaryDoc.createElement("code-block") as CodeBlock;
      const tab = secondaryDoc.createElement("code-tab") as HTMLElement;
      tab.setAttribute("data-label", "Secondary");
      block.appendChild(tab);
      secondaryDoc.body.appendChild(block);
      block.connectedCallback();

      // The block's ownerDocument must be the secondary document
      expect(block.ownerDocument).toBe(secondaryDoc);

      // Verify #codeTabs found the slotted code-tab (proves code-tab is registered)
      expect(block.querySelectorAll("code-tab").length).toBe(1);

      /**
       *
       */
      const tabList = block.shadowRoot?.querySelector(".code-block__tablist");
      expect(tabList).toBeDefined();

      /**
       *
       */
      const directChildren = Array.from(tabList?.children ?? []);
      // The tabList should have children (buttons) if #createTabButtons ran correctly
      expect(directChildren.length).toBeGreaterThan(0);

      /**
       *
       */
      const button = directChildren[0];
      expect(button?.tagName).toBe("BUTTON");

      // RED phase: #createTabButtons uses global document.createElement.
      // The button was created in the global document, not secondaryDoc.
      // After fix: button.ownerDocument === secondaryDoc.
      expect(button?.ownerDocument).toBe(secondaryDoc);
      expect(button?.ownerDocument).not.toBe(document);
    });
  });

  describe("shadow-template fragment ownerDocument", () => {
    it("fragment nodes are owned by shadowRoot.ownerDocument (primary document)", () => {
      /**
       *
       */
      const host = document.createElement("div");
      attachShadowRoot(host);
      /**
       *
       */
      const shadowRoot = host.shadowRoot!;

      renderShadowTemplate(shadowRoot, "<span>content</span>");

      /**
       *
       */
      const span = shadowRoot.querySelector("span");
      expect(span).toBeDefined();
      // Fragment nodes must be owned by shadowRoot.ownerDocument
      expect(span?.ownerDocument).toBe(shadowRoot.ownerDocument);
      expect(span?.ownerDocument).toBe(document);
    });

    it("fragment nodes are owned by shadowRoot.ownerDocument (secondary window)", () => {
      // This test validates that renderShadowTemplate uses
      // shadowRoot.ownerDocument.createRange(), not the global document.
      const secondaryWindow = new Window();
      const secondaryDoc = secondaryWindow.document;

      const host = secondaryDoc.createElement("div");
      attachShadowRoot(host);
      /**
       *
       */
      const shadowRoot = host.shadowRoot!;

      // The shadowRoot's ownerDocument must be the secondary document
      expect(shadowRoot.ownerDocument).toBe(secondaryDoc);
      expect(shadowRoot.ownerDocument).not.toBe(document);

      renderShadowTemplate(shadowRoot, "<span>secondary content</span>");

      /**
       *
       */
      const span = shadowRoot.querySelector("span");
      expect(span).toBeDefined();

      // RED phase: renderShadowTemplate uses document.createRange() from
      // the global document. Fragment nodes are owned by the global document.
      // After fix: span.ownerDocument === shadowRoot.ownerDocument === secondaryDoc.
      expect(span?.ownerDocument).toBe(shadowRoot.ownerDocument);
      expect(span?.ownerDocument).toBe(secondaryDoc);
      expect(span?.ownerDocument).not.toBe(document);
    });
  });

  describe("ownerDocument consistency — cross-document sanity", () => {
    it("button ownerDocument equals block ownerDocument after manual secondary-doc creation", () => {
      // Structural sanity check: verify that a button created via
      // secondaryDoc.createElement has secondaryDoc as its ownerDocument
      const secondaryWindow = new Window();
      const secondaryDoc = secondaryWindow.document;

      const manualButton = secondaryDoc.createElement("button");
      expect(manualButton.ownerDocument).toBe(secondaryDoc);
      expect(manualButton.ownerDocument).not.toBe(document);

      // Now verify the same contract for component-owned buttons
      if (!secondaryDoc.defaultView?.customElements.get("code-block")) {
        secondaryDoc.defaultView?.customElements.define("code-block", CodeBlock);
      }

      const block = secondaryDoc.createElement("code-block") as CodeBlock;
      const tab = secondaryDoc.createElement("code-tab") as HTMLElement;
      tab.setAttribute("data-label", "Test");
      block.appendChild(tab);
      secondaryDoc.body.appendChild(block);
      block.connectedCallback();

      const button = block.shadowRoot?.querySelector(".code-block__tablist button");
      expect(button?.ownerDocument).toBe(block.ownerDocument);
      expect(button?.ownerDocument).toBe(secondaryDoc);
    });
  });
});
