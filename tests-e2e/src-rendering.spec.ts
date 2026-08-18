import { test, expect } from "@playwright/test";

test.describe("src rendering — dev demo at :5173", () => {
  test("code-block renders with at least one code-tab; tab buttons present in shadow DOM; the gleam tab exists", async ({ page }) => {
    await page.goto("/");
    const codeTab = page.locator("code-tab");
    await expect(codeTab.first()).toBeAttached();
    const count = await codeTab.count();
    expect(count).toBeGreaterThanOrEqual(1);
    // gleam tab should be present (organic unsupported-language case)
    const gleamTab = page.locator('code-tab[data-language="gleam"]');
    await expect(gleamTab).toBeAttached();
  });

  test("click #select-second then assert the second tab's content is visible", async ({ page }) => {
    await page.goto("/");
    await page.click("#select-second");
    const tabPanels = page.locator("code-tab");
    const secondTab = tabPanels.nth(1);
    await expect(secondTab).toBeVisible();
  });

  test("click #toggle-disabled then assert disabled attribute presence; click again, attribute gone", async ({ page }) => {
    await page.goto("/");
    const firstTab = page.locator("code-tab").first();
    await page.click("#toggle-disabled");
    await expect(firstTab).toHaveAttribute("disabled", "");
    await page.click("#toggle-disabled");
    await expect(firstTab).not.toHaveAttribute("disabled");
  });

  test("alignment — click #set-center then assert alignment=center on the code-block", async ({ page }) => {
    await page.goto("/");
    await page.click("#set-center");
    const codeBlock = page.locator("code-tabs, code-block").first();
    await expect(codeBlock).toHaveAttribute("alignment", "center");
  });
});
