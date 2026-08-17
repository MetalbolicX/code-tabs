import { describe, expect, it } from "vitest";

import {
  attachShadowRoot,
  renderShadowTemplate,
  syncDisabledFlag,
} from "@/components/shared/shadow-template.mts";

describe("attachShadowRoot", () => {
  it("attaches a shadow root to an element", () => {
    /**
     *
     */
    const element = document.createElement("div");
    /**
     *
     */
    const shadowRoot = attachShadowRoot(element);
    expect(shadowRoot).toBeDefined();
    expect(element.shadowRoot).toBe(shadowRoot);
  });

  it("returns the same shadow root when called twice (idempotent)", () => {
    /**
     *
     */
    const element = document.createElement("div");
    /**
     *
     */
    const first = attachShadowRoot(element);
    /**
     *
     */
    const second = attachShadowRoot(element);
    expect(first).toBe(second);
  });
});

describe("renderShadowTemplate", () => {
  it("replaces prior children and injects parsed nodes", () => {
    /**
     *
     */
    const host = document.createElement("div");
    attachShadowRoot(host);
    /**
     *
     */
    const shadowRoot = host.shadowRoot!;

    // Add some existing content
    shadowRoot.innerHTML = "<p>old content</p>";
    expect(shadowRoot.children.length).toBe(1);

    // Render new template
    renderShadowTemplate(shadowRoot, "<span>new content</span>");

    // Old content should be replaced
    expect(shadowRoot.children.length).toBe(1);
    expect(shadowRoot.children[0].tagName).toBe("SPAN");
    expect(shadowRoot.textContent).toBe("new content");
  });

  it("handles empty template", () => {
    /**
     *
     */
    const host = document.createElement("div");
    attachShadowRoot(host);
    /**
     *
     */
    const shadowRoot = host.shadowRoot!;

    shadowRoot.innerHTML = "<p>old</p>";
    renderShadowTemplate(shadowRoot, "");

    expect(shadowRoot.children.length).toBe(0);
  });
});

describe("syncDisabledFlag", () => {
  it("sets aria-disabled attribute", () => {
    /**
     *
     */
    const button = document.createElement("button");
    syncDisabledFlag(button, true);
    expect(button.getAttribute("aria-disabled")).toBe("true");

    syncDisabledFlag(button, false);
    expect(button.getAttribute("aria-disabled")).toBe("false");
  });

  it("sets disabled property when element supports it", () => {
    /**
     *
     */
    const button = document.createElement("button");
    syncDisabledFlag(button, true);
    expect(button.disabled).toBe(true);

    syncDisabledFlag(button, false);
    expect(button.disabled).toBe(false);
  });

  it("sets aria-disabled on elements without disabled property", () => {
    /**
     *
     */
    const div = document.createElement("div");
    syncDisabledFlag(div, true);
    expect(div.getAttribute("aria-disabled")).toBe("true");
    // div.disabled would be undefined but no error is thrown
  });
});
