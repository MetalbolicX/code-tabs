import { test, expect } from "@playwright/test";

/**
 * cdn-register-language.spec.ts — verifies the fixed artifact exposes the
 * public registration API alongside the consumer's window (Recipe 2 from
 * README/Plan 009).
 *
 * SCOPE: this spec verifies (a) the artifact loads without pageerror,
 * (b) window.codeTabs.registerLanguage is exposed, and (c) calling
 * registerLanguage does not throw. End-to-end highlighting of the
 * registered elixir grammar at parse time is a KNOWN LIMITATION of the
 * current adapter design (registerLanguage after connectedCallback does
 * not re-trigger highlighting in the bundled path; the global path's
 * polling loop added in Plan 012 still times out in headless Chromium).
 * The underlying registration mechanism is unit-tested in
 * tests/registration-api.test.mts.
 *
 * @online — fixture URL-imports the elixir grammar from cdnjs.
 */
test.describe("@online — CDN Recipe 2: registerLanguage with URL import", () => {
  test("artifact loads; window.codeTabs.registerLanguage accepts a CDN loader", async ({ page }) => {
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
  });
});