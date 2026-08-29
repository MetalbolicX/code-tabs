import { test, expect } from "@playwright/test";

/**
 * grammar-resilience.spec.ts — verifies bounded retry and highlight-error detail.
 *
 * Uses page.route to simulate transient CDN failures without real network access,
 * so this test is offline-safe (no @online tag needed).
 *
 * Bounded retry contract (WU3):
 * - Max 3 attempts with 1 s fixed delay between each
 * - After 3 failures: highlight-error fires with {language, reason: "retry-exhausted", attempts: 3}
 * - highlight-state transitions to "unsupported"
 */

test.describe("grammar resilience — bounded retry + highlight-error detail", () => {
  test("highlight-error detail includes language, reason, and attempts after retry exhaustion", async ({ page }) => {
    // Intercept erlang grammar CDN requests: fail all attempts.
    const CDN_URL =
      "https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/prism-erlang.min.js";

    await page.route(CDN_URL, async (route) => {
      // All attempts fail — simulating a permanently unreachable CDN.
      await route.abort("failed");
    });

    await page.goto("http://localhost:4174/tests-e2e/fixtures/grammar-resilience.html");

    // Listen for highlight-error on the code-tab element (bubbles:false, composed:true).
    await page.evaluate(() => {
      const tab = document.querySelector("code-tab")!;
      (window as unknown as { __highlightErrors: unknown[] }).__highlightErrors = [];
      tab.addEventListener("highlight-error", (e: Event) => {
        const ce = e as CustomEvent<{ language: string; reason?: string; attempts?: number }>;
        (window as unknown as { __highlightErrors: unknown[] }).__highlightErrors.push(ce.detail);
      });
    });

    // Wait long enough for 3 retry attempts (1 s delay each = ~3 s total).
    await page.waitForTimeout(5_000);

    // Verify highlight-state is "unsupported" after retry exhaustion.
    const tab = page.locator("code-tab").first();
    await expect(tab).toHaveAttribute("highlight-state", "unsupported", { timeout: 10_000 });

    // Collect highlight-error events from the page.
    const errors = await page.evaluate(
      () => (window as unknown as { __highlightErrors?: unknown[] }).__highlightErrors ?? [],
    );
    const errorEvents = errors as Array<{ language: string; reason?: string; attempts?: number }>;

    // Assert at least one highlight-error was dispatched.
    expect(
      errorEvents.length,
      `Expected highlight-error events, got: ${JSON.stringify(errorEvents)}`,
    ).toBeGreaterThan(0);

    // The last highlight-error (after retry exhaustion) should carry the retry detail.
    const lastError = errorEvents[errorEvents.length - 1];
    expect(lastError.language).toBe("erlang");
    expect(lastError.reason).toBe("retry-exhausted");
    expect(lastError.attempts).toBe(3);
  });

  test("Gleam (unsafe catalog-miss) remains loaded without probing", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("http://localhost:4174/tests-e2e/fixtures/grammar-resilience.html");

    // Change the language to an unsafe catalog miss (uppercase Gleam).
    await page.evaluate(() => {
      const tab = document.querySelector("code-tab") as HTMLElement & { setAttribute: (k: string, v: string) => void };
      tab.setAttribute("data-language", "Gleam");
    });

    // Unsafe catalog misses leave the existing loaded state unchanged without probing or retrying.
    const tab = page.locator("code-tab").first();
    await expect(tab).toHaveAttribute("highlight-state", "loaded", { timeout: 5_000 });
    expect(pageErrors).toHaveLength(0);
  });
});
