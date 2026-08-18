import { test, expect } from "@playwright/test";

test.describe("src clipboard — dev demo at :5173", () => {
  test("click the copy button on the first code-tab; clipboard contains the tab's code content", async ({ page }) => {
    await page.goto("/");
    const firstTab = page.locator("code-tab").first();
    // Copy button is .code-snippet__copy in the shadow DOM
    const copyButton = firstTab.locator(".code-snippet__copy");
    await expect(copyButton).toBeAttached();
    await copyButton.click();
    const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
    // Verify clipboard contains recognizable code from the first (Vue/html) tab.
    // We check for key fragments since exact whitespace depends on how the
    // browser normalizes the template content when copying.
    expect(clipboardText).toContain("import { ref } from \"vue\"");
    expect(clipboardText).toContain("const count = ref(0)");
    expect(clipboardText).toContain("<button @click=\"count++\">");
  });
});
