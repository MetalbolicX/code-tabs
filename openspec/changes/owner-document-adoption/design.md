# Design: Owner-Document Rendering and Element Adoption

> Change: `owner-document-adoption` · Plan 017 · resolves open decisions (a)–(f).

## Technical Approach

Every DOM factory derives its document from a destination owner (`this.ownerDocument`, `shadowRoot.ownerDocument`) instead of the module-realm global `document`. Editor-style installation becomes a per-document idempotent `injectEditorStyles(target?: Document)`. `connectedCallback`/`adoptedCallback` re-ensure styles. Primary-document behavior is unchanged: the import-time install claims the WeakMap slot, so component-initiated installs are no-ops there.

## Architecture Decisions

### Decision (a): Public `injectEditorStyles` shape

**Choice**: `injectEditorStyles(target?: Document): void`; omitted → global `document`. Gate reads `(target ?? document).defaultView?.hsInEditor` — identical to `window.hsInEditor` in the primary document (`document.defaultView === window`).
**Rejected**: `injectEditorStylesFor(doc)` (splits the primitive); required parameter (breaks zero-arg callers — forbidden).
**Why**: one primitive; `src/index.mts:7` import-time call stays verbatim.

### Decision (b): Style install point and uniqueness

**Choice**: `CodeBlock`/`CodeTab` call `injectEditorStyles(this.ownerDocument)` at the end of `connectedCallback` and in a new thin `adoptedCallback()`. Constructor stays side-effect-free. Uniqueness = the WeakMap probe from (c): first component in a document installs, later calls are O(1) no-ops. No re-render in `adoptedCallback`; insertion into B re-triggers `connectedCallback`.
**Rejected**: consumer-explicit install only (adopted Document B stays unstyled); constructor install (anti-pattern).

### Decision (c): Per-document style state

**Choice**: `const installedStyles = new WeakMap<Document, CSSStyleSheet | HTMLStyleElement>()` in `editor-styles.mts`.
**Rejected**: `WeakSet<Document>` (cannot record which mechanism owns the install); `Map` (leaks churned iframe documents).
**Why**: one probe answers "installed?"; value doubles as degradation-artifact handle; GC-safe.

### Decision (d): Prism fallback style ownership

**Choice**: owned by the destination shadow root's document. Port widens to `createFallbackStyle(target?: Document): HTMLStyleElement | null` — backward compatible (0-arg implementations remain assignable). `code-tab.mts#bindThemeErrorHandler` passes `this.ownerDocument`; the adapter uses `target ?? document`. No adapter caching: one element serves one shadow root; the per-instance `fallbackInjected` guard prevents duplicates.
**Rejected**: adapter-instance cache (one element cannot live in two roots); `document.head` scope (CSS targets `:host`).

### Decision (e): Cross-realm support statement

**Choice**: supported = same-origin documents whose realm's `customElements` registry has `code-block`/`code-tab` registered from this library's exported classes **before** creation (canonical recipe: import the ESM bundle inside the iframe). Sheets use the target realm's `CSSStyleSheet`. Unregistered destinations degrade to inert unknown elements without throwing; no polyfill (plan STOP honored). Cross-origin unsupported.
**Rejected**: cross-realm auto-registration (requires polyfill — out of scope).

### Decision (f): Test-layer mapping — see Testing Strategy.

## Data Flow

```
connect/adopt → injectEditorStyles(ownerDocument): WeakMap hit → no-op;
miss → realm CSSStyleSheet → adoptedStyleSheets, or on throw → head <style>
renderShadowTemplate → shadowRoot.ownerDocument.createRange()
buttons / fallback style → this.ownerDocument.createElement
```

## File Changes

| File | Action | Description |
|------|--------|-------------|
| `src/utils/editor-styles.mts` | Modify | optional `target`, WeakMap state, realm constructor, `<style>` fallback |
| `src/highlighting/port.mts` | Modify | `createFallbackStyle(target?: Document)` |
| `src/highlighting/adapters/prism-adapter.mts` | Modify | `target ?? document` |
| `src/components/shared/shadow-template.mts` | Modify | range from `shadowRoot.ownerDocument` |
| `src/components/code-block/code-block.mts` | Modify | `#createTabButtons` owner doc; connect/adopt style-ensure |
| `src/components/code-tab/code-tab.mts` | Modify | connect/adopt style-ensure; owner to fallback |
| `src/index.mts` | Unchanged | import-time call verbatim |
| `tests/editor-styles.test.mts`, `tests/document-ownership.test.mts` | Create | scenarios 1, 4, 5, 6 + node ownership |
| `tests-e2e/fixtures/owner-document-adoption.html`, `tests-e2e/src-owner-document.spec.ts` | Create | scenarios 2–3, offline |
| `README.md` | Modify | support statement (e) |

## Interfaces / Contracts

```ts
const injectEditorStyles = (target?: Document): void;             // utils/editor-styles.mts
createFallbackStyle(target?: Document): HTMLStyleElement | null;  // highlighting/port.mts
```

## Testing Strategy

| # | Scenario | Layer | Proof |
|---|----------|-------|-------|
| 1 | Primary-document unchanged | Unit (existing) | suites untouched + no-arg `injectEditorStyles()` test |
| 2 | Direct creation in iframe doc | Unit → e2e fallback | happy-dom `new Window()`: `button.ownerDocument`, fragment owner; registry-blocked → Playwright |
| 3 | Adopted A→B functional | E2E offline | same-origin iframe: tabs render, click, `highlight-state`, selection, copy |
| 4 | Idempotent per-document | Unit | A→B→A call order; counts stay 1 |
| 5 | No duplicates under churn | Unit (+ e2e pass) | connect/disconnect/adopt loop; one button per tab, one style per doc |
| 6 | Degrade without `adoptedStyleSheets` | Unit | stub document lacking API → `<style>` in `head`, no throw |

Scenario 5 pins listener dedup behaviorally (re-render-per-connect yields fresh nodes). E2E uses a bundled Prism language (`js`) to stay offline.

## Threat Matrix

N/A — no routing, shell, subprocess, VCS/PR automation, executable-file classification, or process-integration boundary.

## Change-Risk Analysis

| Risk | Sev | Mitigation |
|------|-----|------------|
| Cross-realm `adoptedStyleSheets` throws `NotAllowedError` | Med | realm constructor + `try/catch` fallback (scenario 6) |
| happy-dom mis-models registry/adoption | Med | layer fallback to Playwright (f) |
| Editor flag set after import installs late | Low | additive inside `hsInEditor` windows only; documented |
| Port widening breaks custom highlighters | Low | optional param is source-compatible |
| Coverage floors 82/74/73/87 | Low | new code fully covered |

## Migration / Rollout

No migration required. Work-unit commits on `feature/017-owner-document-adoption`; each leaves gates green; revert in reverse order.

## Delivery Strategy

Work units: **WU1** SDD artifacts (`docs(sdd)`) · **WU2** node/template ownership, tests RED-first (`feat(components)`) · **WU3** style lifecycle + port widening + tests (`feat(utils)`) · **WU4** e2e adoption spec + README (`test(e2e)`, `docs`).

Forecast ~580 authored lines (~100 runtime, ~320 unit, ~160 e2e/docs):
`Decision needed before apply: No` · `Chained PRs recommended: No` (work-unit commits; re-escalate only if review demands) · `400-line budget risk: Medium`

## Open Questions

None — all plan-017 decisions resolved; tasks phase refines test scaffolding only.
