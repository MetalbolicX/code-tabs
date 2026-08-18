import { test, expect } from "@playwright/test";

/**
 * cdn-register-language.spec.ts — verifies end-to-end elixir highlighting via
 * Recipe 2 (registerLanguage after mount). When the page script calls
 * window.codeTabs.registerLanguage("elixir", () => import(CDN URL)), the thunk
 * lands in prismComponentLoaders and the grammar-events notification triggers a
 * re-run of #applyHighlighting on the already-mounted tab.
 *
 * @online — fixture URL-imports the elixir grammar from cdnjs.
 */
test.describe("@online — CDN Recipe 2: registerLanguage with URL import", () => {
  test("registerLanguage works; elixir tab re-renders and tokenizes end-to-end", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("http://localhost:4174/tests-e2e/fixtures/cdn-register-language.html");

    // No pageerror — the artifact loads cleanly.
    expect(pageErrors).toHaveLength(0);

    // window.codeTabs.registerLanguage must be present and callable.
    const registered = await page.evaluate(() => {
      if (typeof window.codeTabs?.registerLanguage !== "function") return false;
      try {
        window.codeTabs.registerLanguage(
          "elixir",
          () => import("https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/prism-elixir.min.js"),
        );
        return true;
      } catch {
        return false;
      }
    });
    expect(registered).toBe(true);

    // Deferred highlighting contract: the tab eventually tokenizes.
    const tab = page.locator("code-tab").first();
    await expect(tab).toHaveAttribute("highlight-state", "loaded", { timeout: 20_000 });
    const tokenCount = await tab.locator("code .token").count();
    expect(tokenCount).toBeGreaterThan(0);
  });
});
