import { test, expect } from "@playwright/test";

/**
 * cdn-global-prism.spec.ts — verifies the fixed artifact loads cleanly
 * alongside a consumer-provided global Prism (Recipe 1 from README/Plan 009).
 *
 * SCOPE: this spec verifies the artifact DOES NOT CRASH when the consumer
 * also loads Prism via classic <script> tags. Full autoloader-driven elixir
 * highlighting requires a deferred-highlighting adapter change (separate
 * follow-up plan); for now we pin: (a) no pageerror, (b) custom elements
 * defined, (c) window.Prism present as the consumer global.
 *
 * @online — fixture loads classic-script CDN resources.
 */
test.describe("@online — CDN Recipe 1: global Prism + autoloader", () => {
  test("artifact loads cleanly; window.Prism is the consumer global", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("http://localhost:4174/tests-e2e/fixtures/cdn-global-prism.html");

    // No pageerror — the artifact loads cleanly.
    expect(pageErrors).toHaveLength(0);

    // The custom element must be registered.
    const isCodeTabDefined = await page.evaluate(() => {
      return customElements.get("code-tab") !== undefined;
    });
    expect(isCodeTabDefined).toBe(true);

    // window.Prism must be present (the CDN-loaded classic script).
    const prismType = await page.evaluate(() => typeof window.Prism);
    expect(prismType).toBe("object");
  });

  test("elixir reaches highlight-state=loaded with token spans (autoloader-driven)", async ({ page }) => {
    await page.goto("http://localhost:4174/tests-e2e/fixtures/cdn-global-prism.html");

    // Wait for the elixir tab to be highlighted by the autoloader.
    // NOTE: 60s timeout because the autoloader fetches from CDN and may be slow
    // in some CI environments. This is a known knob; reduce if network is fast.
    await page.waitForFunction(
      () => {
        const tab = document.querySelector("code-tab");
        return tab?.getAttribute("highlight-state") === "loaded";
      },
      { timeout: 60_000 },
    );

    // data-prism-supported must be true.
    const supported = await page.evaluate(() => {
      return document.querySelector("code-tab")?.getAttribute("data-prism-supported");
    });
    expect(supported).toBe("true");

    // There must be at least one .token span inside the shadow DOM.
    const tokenCount = await page.evaluate(() => {
      const tab = document.querySelector("code-tab");
      return tab?.shadowRoot?.querySelectorAll(".token").length ?? 0;
    });
    expect(tokenCount).toBeGreaterThan(0);
  });
});