import { test, expect } from "@playwright/test";

/**
 * cdn-register-language.spec.ts — characterizes Recipe 2
 * (`registerLanguage` with a URL import) against the current artifact.
 *
 * CURRENT BEHAVIOR (characterized, not a happy path): the fixture calls
 * `window.codeTabs.registerLanguage(...)` from an inline module script
 * that runs BEFORE `dist/index.mjs` evaluates. At that moment,
 * `window.codeTabs` is undefined (the artifact has not yet run its
 * side-effect that creates it). The artifact itself then throws on its
 * own `import e from "prismjs"` bare specifier and never registers the
 * custom element. So Recipe 2 cannot work end-to-end with the published
 * artifact as-is — a future plan must add an import map, switch the
 * artifact's top-level Prism import, or vendor prismjs.
 *
 * Originally tagged `@online` because the fixture URL-imports a grammar
 * from cdnjs; the tag is preserved for skip-on-offline semantics even
 * though the failure does not actually require network.
 */
test.describe("@online — CDN Recipe 2: registerLanguage with URL import", () => {
  test("page surfaces the prismjs module-specifier error (artifact fails before window.codeTabs is set)", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("http://localhost:4174/tests-e2e/fixtures/cdn-register-language.html");

    // The inline registerLanguage script may also throw (because
    // window.codeTabs is undefined at that point), AND the artifact's
    // top-level bare import will throw when the artifact module evaluates.
    // Both surface as pageerrors; we assert at least one mentions the
    // module-specifier failure so the consumer sees an actionable signal.
    expect(pageErrors.length).toBeGreaterThan(0);
    const combined = pageErrors.join("\n");
    expect(combined).toContain("Failed to resolve module specifier");
    expect(combined).toContain("prismjs");
  });

  test("window.codeTabs is undefined (artifact never ran) and <code-tab> is NEVER registered", async ({ page }) => {
    await page.goto("http://localhost:4174/tests-e2e/fixtures/cdn-register-language.html");

    const codeTabsUndefined = await page.evaluate(() => {
      return typeof window.codeTabs === "undefined";
    });
    expect(codeTabsUndefined).toBe(true);

    const isCodeTabDefined = await page.evaluate(() => {
      return customElements.get("code-tab") !== undefined;
    });
    expect(isCodeTabDefined).toBe(false);
  });
});
