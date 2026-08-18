import { test, expect } from "@playwright/test";

/**
 * artifact-esm.spec.ts — characterizes the bare-specifier limitation of the
 * dist artifact.
 *
 * KNOWN LIMITATION (see Plan 009 Phase A evidence and the warning in
 * tests-e2e/fixtures/artifact-esm.html): `dist/index.mjs` opens with
 * `import e from "prismjs"` which is a bare specifier. A browser without
 * an import map or a globally-available `Prism` cannot resolve it, so the
 * module fails to load BEFORE any custom element is registered. The
 * `<code-tab>` elements in the page stay as unknown HTML elements and
 * never reach a terminal `highlight-state`.
 *
 * These tests pin that behavior so:
 *   1. We do not silently regress to a "happy path" assertion that the
 *      component reaches "loaded" / "unsupported" — that outcome is
 *      unreachable given the current artifact.
 *   2. If a future plan fixes the artifact (e.g. switches to a CDN script
 *      tag, ships an import map, or vendors prismjs), these tests will
 *      fail loudly and force the maintainer to update them.
 *
 * The pageerror string asserted below is the canonical Chromium message
 * for a bare specifier with no import map; it matches the plan-009
 * evidence and will be stable across Chromium versions.
 */
test.describe("artifact ESM — served from :4174 — bare-specifier limitation", () => {
  test("page surfaces the prismjs module-specifier error to the consumer (no silent failure)", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("http://localhost:4174/tests-e2e/fixtures/artifact-esm.html");

    // The consumer MUST see a visible, actionable error in DevTools — not a
    // silent upgrade of nothing. The verbatim Chromium message is pinned
    // here; if the upstream phrasing changes, update this assertion.
    expect(pageErrors.length).toBeGreaterThan(0);
    const combined = pageErrors.join("\n");
    expect(combined).toContain("Failed to resolve module specifier");
    expect(combined).toContain("prismjs");
  });

  test('<code-tab> custom element is NEVER registered (module failed to load) and the elements stay as unknown HTML', async ({ page }) => {
    await page.goto("http://localhost:4174/tests-e2e/fixtures/artifact-esm.html");

    // The module-level `import e from "prismjs"` throws synchronously, so
    // the <code-tab> registration side-effect never runs. If the artifact
    // is ever fixed (CDN script, import map, vendored prism), this assertion
    // will fail and force a spec update.
    const isCodeTabDefined = await page.evaluate(() => {
      return customElements.get("code-tab") !== undefined;
    });
    expect(isCodeTabDefined).toBe(false);

    // The <code-tab> tags stay as plain HTMLUnknownElement — no shadow
    // root, no highlight-state attribute, no upgrade. We assert the
    // attribute is absent because the upgraded component would set
    // `highlight-state` to "loading" or a terminal value, while the
    // un-upgraded element has nothing at all.
    const jsTab = page.locator('code-tab[data-language="javascript"]');
    await expect(jsTab).toBeAttached();
    const highlightState = await jsTab.getAttribute("highlight-state");
    expect(highlightState).toBeNull();
  });
});
