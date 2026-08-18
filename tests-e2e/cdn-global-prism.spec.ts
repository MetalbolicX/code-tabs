import { test, expect } from "@playwright/test";

/**
 * cdn-global-prism.spec.ts — verifies end-to-end elixir highlighting via
 * Recipe 1 (global Prism + autoloader). The bundled prism-core's clobber of
 * window.Prism is undone by the snapshot/restore in prism-adapter, so the
 * consumer's autoloader-equipped instance drives highlightAllUnder and fetches
 * the elixir grammar at parse time.
 *
 * @online — fixture loads classic-script CDN resources.
 */
test.describe("@online — CDN Recipe 1: global Prism + autoloader", () => {
  test("artifact loads cleanly; window.Prism is the consumer global; elixir highlights end-to-end", async ({ page }) => {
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

    // The consumer's autoloader must still be attached to the live global —
    // proves the bundled core's clobber was undone.
    const hasAutoloader = await page.evaluate(() => {
      const prism = window as unknown as { Prism?: { plugins?: Record<string, unknown> } };
      return Boolean(prism.Prism?.plugins?.autoloader);
    });
    expect(hasAutoloader).toBe(true);

    // Deferred highlighting contract: the tab eventually tokenizes.
    const tab = page.locator("code-tab").first();
    await expect(tab).toHaveAttribute("highlight-state", "loaded", { timeout: 20_000 });
    const tokenCount = await tab.locator("code .token").count();
    expect(tokenCount).toBeGreaterThan(0);
  });
});
