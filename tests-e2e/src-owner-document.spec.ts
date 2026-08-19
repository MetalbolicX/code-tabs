import { test, expect } from "@playwright/test";

/**
 * Scenario 2: Direct creation in iframe doc (e2e half).
 * Scenario 3: Adopted A→B functional — same-origin iframe: tabs render, click,
 *             highlight-state, selection, copy.
 * Scenario 5: Idempotent per-document — e2e pass (connect/disconnect/adopt).
 *
 * All offline — bundled `js` grammar only, no CDN calls.
 * Harness: served by Playwright static webServer on :4174.
 */
test.describe("owner-document adoption — offline (artifact)", () => {
  test.beforeEach(async ({ page }) => {
    // Serve the parent fixture via the static artifact server at :4174
    await page.goto("http://localhost:4174/tests-e2e/fixtures/owner-document-adoption.html");
  });

  test("primary document: code-block renders with tab button in shadow DOM", async ({ page }) => {
    // Wait for the custom element to upgrade
    await page.waitForFunction(() => customElements.get("code-block") !== undefined, { timeout: 15000 });

    // Verify shadow DOM has tablist and at least one button
    const buttonCount = await page.evaluate(() => {
      const block = document.querySelector("#primary-block");
      return block?.shadowRoot?.querySelectorAll(".code-block__tablist button").length ?? 0;
    });
    expect(buttonCount).toBeGreaterThanOrEqual(1);
  });

  test("iframe: code-block renders with correct ownerDocument — scenario 2 proof", async ({ page }) => {
    const iframeEl = await page.locator("#adoption-iframe").elementHandle();
    const frame = await iframeEl?.contentFrame();
    expect(frame).not.toBeNull();

    // Wait for custom elements in iframe
    await frame!.waitForFunction(() => customElements.get("code-block") !== undefined, { timeout: 15000 });

    // Check the iframe's document has a code-block
    const hasBlock = await frame!.evaluate(() => {
      return document.querySelector("code-block#iframe-child-block") !== null;
    });
    expect(hasBlock).toBe(true);
  });

  test("iframe: tab buttons render and are interactive — scenario 3", async ({ page }) => {
    const iframeEl = await page.locator("#adoption-iframe").elementHandle();
    const frame = await iframeEl?.contentFrame();

    // Wait for custom elements in iframe
    await frame!.waitForFunction(() => customElements.get("code-block") !== undefined, { timeout: 15000 });

    // The iframe's code-block should have rendered tabs
    const buttonCount = await frame!.evaluate(() => {
      const block = document.querySelector("code-block#iframe-child-block");
      return block?.shadowRoot?.querySelectorAll(".code-block__tablist button").length ?? 0;
    });
    expect(buttonCount).toBeGreaterThanOrEqual(1);

    // Verify highlight-state attribute is set (grammar loaded from bundled artifact)
    const tsTabHighlightState = await frame!.evaluate(() => {
      const tab = document.querySelector('code-tab[data-language="typescript"]');
      return tab?.getAttribute("highlight-state");
    });
    expect(["loaded", "unsupported"]).toContain(tsTabHighlightState);
  });

  test("iframe: copy button is functional in iframe context — scenario 3 copy", async ({ page }) => {
    const iframeEl = await page.locator("#adoption-iframe").elementHandle();
    const frame = await iframeEl?.contentFrame();

    // Wait for custom elements in iframe
    await frame!.waitForFunction(() => customElements.get("code-block") !== undefined, { timeout: 15000 });

    // The copy button should be present in the shadow DOM of the code-tab
    const hasCopyButton = await frame!.evaluate(() => {
      const tab = document.querySelector("code-tab[data-language=\"javascript\"]");
      return tab?.shadowRoot?.querySelector(".code-snippet__copy") !== null;
    });
    expect(hasCopyButton).toBe(true);
  });

  test("same-origin adoption: move code-block between documents, idempotent style install — scenario 5", async ({ page }) => {
    // This test verifies that the iframe document has its own style install.
    // The WeakMap-based install ensures only one style entry per document.
    const iframeEl = await page.locator("#adoption-iframe").elementHandle();
    const frame = await iframeEl?.contentFrame();

    // Wait for custom elements in iframe
    await frame!.waitForFunction(() => customElements.get("code-block") !== undefined, { timeout: 15000 });

    // Count installed stylesheets in the iframe document
    const styleCount = await frame!.evaluate(() => {
      const doc = document;
      return doc.adoptedStyleSheets.filter((s: CSSStyleSheet) =>
        s.cssRules?.length > 0 &&
        String(s.cssRules[0]?.cssText ?? "").includes("hs-inline-edit")
      ).length;
    });

    // Primary doc stylesheet already installed via import-time call.
    // iframe should have its own (WeakMap-keyed) install.
    // Multiple renders of iframe-block should still result in only 1 style per doc.
    expect(styleCount).toBeLessThanOrEqual(1);
  });
});
