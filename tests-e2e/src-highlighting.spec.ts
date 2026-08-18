import { test, expect } from "@playwright/test";

test.describe("src highlighting — dev demo at :5173", () => {
  test("gleam code-tab reaches highlight-state=unsupported", async ({ page }) => {
    await page.goto("/");
    const gleamTab = page.locator('code-tab[data-language="gleam"]');
    await expect(gleamTab).toHaveAttribute("highlight-state", "unsupported");
  });

  test("python code-tab reaches highlight-state=loaded and has at least one .token span", async ({ page }) => {
    await page.goto("/");
    const pythonTab = page.locator('code-tab[data-language="python"]');
    await expect(pythonTab).toHaveAttribute("highlight-state", "loaded", { timeout: 15_000 });
    const tokenCount = await pythonTab.locator("code").locator(".token").count();
    expect(tokenCount).toBeGreaterThan(0);
  });

  test("html code-tab reaches highlight-state=loaded and has .token spans > 0", async ({ page }) => {
    await page.goto("/");
    const htmlTab = page.locator('code-tab[data-language="html"]').first();
    await expect(htmlTab).toHaveAttribute("highlight-state", "loaded", { timeout: 15_000 });
    const tokenCount = await htmlTab.locator("code").locator(".token").count();
    expect(tokenCount).toBeGreaterThan(0);
  });
});
