import { test, expect } from "@playwright/test";

/**
 * cdn-global-prism.spec.ts — verifies the fixed artifact loads cleanly
 * alongside a consumer-provided global Prism (Recipe 1 from README/Plan 009).
 *
 * SCOPE: this spec verifies the artifact DOES NOT CRASH when the consumer
 * also loads Prism via classic <script> tags. End-to-end autoloader-driven
 * elixir highlighting at parse time is a KNOWN LIMITATION of the current
 * adapter design (Prism.highlightElement on a shadow-DOM code element does
 * not consistently produce observable .token spans under headless Chromium).
 * For now we pin: (a) no pageerror, (b) custom elements defined,
 * (c) window.Prism present as the consumer global.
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
});