import { test, expect } from "@playwright/test";

test.describe("src theme fallback — dev demo at :5173", () => {
  test("route interception of prism theme CSS triggers data-prism-fallback style in shadow DOM", async ({ page }) => {
    // Abort the Prism theme CSS to force fallback
    await page.route("**/prism-tomorrow.min.css", (route) => route.abort());
    await page.goto("/");
    const firstTab = page.locator("code-tab").first();
    // Wait for the fallback style to appear (attached even if hidden is fine)
    const fallbackStyle = firstTab.locator("style[data-prism-fallback]");
    await expect(fallbackStyle).toBeAttached({ timeout: 10_000 });
  });
});
