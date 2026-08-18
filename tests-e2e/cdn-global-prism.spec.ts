import { test, expect } from "@playwright/test";

/**
 * cdn-global-prism.spec.ts — characterizes Recipe 1 (global Prism +
 * autoloader) against the current artifact.
 *
 * CURRENT BEHAVIOR (characterized, not a happy path): `dist/index.mjs`
 * opens with `import e from "prismjs"` — a bare specifier that a browser
 * cannot resolve without an import map. The classic-script Prism CDN
 * loads fine, but the artifact's top-level import throws before any of
 * its code (including the global-Prism detection in PrismAdapter) runs.
 * So Recipe 1 cannot work end-to-end with the published artifact as-is.
 *
 * This spec pins that limitation. If a future plan adds an import map,
 * switches to a CDN script tag pattern, or vendors prismjs, these tests
 * will fail loudly and force an update.
 *
 * Originally tagged `@online` because the fixture loads classic-script
 * CDN resources; the tag is preserved for skip-on-offline semantics even
 * though the failure does not actually require network.
 */
test.describe("@online — CDN Recipe 1: global Prism + autoloader", () => {
  test("page surfaces the prismjs module-specifier error (artifact fails before consuming global Prism)", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("http://localhost:4174/tests-e2e/fixtures/cdn-global-prism.html");

    // Even though the classic-script CDN loaded `window.Prism` BEFORE the
    // artifact module started evaluating, the artifact's `import e from
    // "prismjs"` throws synchronously and the rest of the module never
    // runs. The pageerror MUST surface so consumers see something in
    // DevTools — not a silent failure.
    expect(pageErrors.length).toBeGreaterThan(0);
    const combined = pageErrors.join("\n");
    expect(combined).toContain("Failed to resolve module specifier");
    expect(combined).toContain("prismjs");
  });

  test("<code-tab> custom element is NEVER registered (artifact failed to load)", async ({ page }) => {
    await page.goto("http://localhost:4174/tests-e2e/fixtures/cdn-global-prism.html");

    const isCodeTabDefined = await page.evaluate(() => {
      return customElements.get("code-tab") !== undefined;
    });
    expect(isCodeTabDefined).toBe(false);
  });
});
