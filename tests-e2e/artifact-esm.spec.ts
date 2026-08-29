import { test, expect } from "@playwright/test";

/**
 * artifact-esm.spec.ts — verifies the fixed artifact (Plan 011) works end-to-end.
 *
 * FIXED (Plan 011): `dist/index.mjs` no longer contains bare `import e from "prismjs"`.
 * Prism core and all 21 bundled grammars are inlined or emitted as relative-chunk
 * dynamic imports (./prism-*.min-HASH.mjs). The module loads in a browser from any
 * static file server without import maps or global Prism.
 *
 * This spec verifies the success contract:
 *   1. Custom elements register without pageerror.
 *   2. The javascript tab highlights via the bundled grammar chunk (token spans appear).
 *   3. Elixir (not in the 21-grammar map) surfaces as `highlight-state="unsupported"`.
 */
test.describe("artifact ESM — served from :4174 — fixed artifact", () => {
  test("module loads and registers both custom elements", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // Abort all cdnjs requests (theme + fallback component fetches) so they cannot
    // hold the document load event offline. This uses a broad pattern since both
    // prism theme links and component-auto-fetch fall through the same CDN base.
    await page.route("**/cdnjs.cloudflare.com/**", (route) => route.abort());
    await page.goto("http://localhost:4174/tests-e2e/fixtures/artifact-esm.html");

    // After the fix, no pageerror should fire — the module loads cleanly.
    expect(pageErrors).toHaveLength(0);

    // Both custom elements must be defined.
    const result = await page.evaluate(() => {
      return {
        codeTab: customElements.get("code-tab") !== undefined,
        codeBlock: customElements.get("code-block") !== undefined,
      };
    });
    expect(result.codeTab).toBe(true);
    expect(result.codeBlock).toBe(true);
  });

  test("javascript code-tab reaches highlight-state=loaded with real token spans", async ({ page }) => {
    // Abort all cdnjs requests (theme + fallback component fetches) so they cannot
    // hold the document load event offline. This uses a broad pattern since both
    // prism theme links and component-auto-fetch fall through the same CDN base.
    await page.route("**/cdnjs.cloudflare.com/**", (route) => route.abort());
    await page.goto("http://localhost:4174/tests-e2e/fixtures/artifact-esm.html");

    // Wait for the javascript tab to reach highlight-state=loaded.
    const jsTab = page.locator('code-tab[data-language="javascript"]');
    await expect(jsTab).toHaveAttribute("highlight-state", "loaded", { timeout: 10000 });

    // The grammar chunk loaded via relative URL and produced real Prism tokens.
    const tokenCount = await page.evaluate(() => {
      const tab = document.querySelector('code-tab[data-language="javascript"]');
      return tab?.shadowRoot?.querySelectorAll(".token").length ?? 0;
    });
    expect(tokenCount).toBeGreaterThan(0);
  });

  test("elixir code-tab reaches highlight-state=unsupported", async ({ page }) => {
    // Abort all cdnjs requests (theme + fallback component fetches) so they cannot
    // hold the document load event offline. This uses a broad pattern since both
    // prism theme links and component-auto-fetch fall through the same CDN base.
    await page.route("**/cdnjs.cloudflare.com/**", (route) => route.abort());
    await page.goto("http://localhost:4174/tests-e2e/fixtures/artifact-esm.html");

    // Elixir is not in the 21-grammar map; the component must surface unsupported.
    // The browser DOM snapshot (see error-context.md from the prior run) confirms
    // the elixir tab renders the raw template as plain text — no token spans —
    // which is the contract for the "unsupported" branch.
    const elixirTab = page.locator('code-tab[data-language="elixir"]');
    await expect(elixirTab).toHaveAttribute("highlight-state", "unsupported", { timeout: 5000 });
    await expect(elixirTab).toHaveAttribute("data-prism-supported", "false");

    // Sanity: no token spans inside the elixir shadow root.
    const tokenCount = await page.evaluate(() => {
      const tab = document.querySelector('code-tab[data-language="elixir"]');
      return tab?.shadowRoot?.querySelectorAll(".token").length ?? 0;
    });
    expect(tokenCount).toBe(0);
  });
});
