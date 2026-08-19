import { test, expect } from "@playwright/test";

/**
 * cdn-auto-fetch.spec.ts — verifies zero-config auto-fetch of non-bundled grammars.
 *
 * With auto-fetch enabled by default, a catalog language (erlang) that is NOT in
 * the 21-grammar static map is fetched from cdnjs at runtime on first use.
 * This test requires network access (marked @online).
 */
test.describe("@online — auto-fetch: zero-config non-bundled grammar", () => {
  test("erlang tab fetches its grammar and tokenizes end-to-end", async ({ page }) => {
    const pageErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("requestfailed", (req) => failedRequests.push(`${req.url()} — ${req.failure()?.errorText}`));

    await page.goto("http://localhost:4174/tests-e2e/fixtures/cdn-auto-fetch.html");
    expect(pageErrors, `page errors: ${JSON.stringify(pageErrors)}`).toHaveLength(0);
    expect(failedRequests, `failed requests: ${JSON.stringify(failedRequests)}`).toHaveLength(0);

    const tab = page.locator("code-tab").first();
    await expect(tab).toHaveAttribute("highlight-state", "loaded", { timeout: 20_000 });

    const tokenCount = await tab.locator("code .token").count();
    expect(tokenCount).toBeGreaterThan(0);
  });
});
