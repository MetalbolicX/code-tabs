# Tasks: Owner-Document Rendering and Element Adoption

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | ~580 total (~100 runtime · ~320 unit · ~160 e2e/docs) |
| 400-line budget risk | Medium |
| Chained PRs recommended | No (work-unit commits; re-escalate only if review demands) |
| Suggested split | Single PR from `feature/017-owner-document-adoption`, commits WU1→WU4 |
| Delivery strategy | exception-ok |
| Chain strategy | pending |

Decision needed before apply: No
Chained PRs recommended: No
Chain strategy: pending
400-line budget risk: Medium

### Suggested Work Units

| Unit | Goal | Likely PR | Focused test command | Runtime harness | Rollback boundary |
|-------|------|-----------|----------------------|-----------------|-------------------|
| WU1 | SDD artifacts committed | same PR (`docs(sdd)`) | file exists under `openspec/changes/owner-document-adoption/` | N/A — docs only | delete SDD files |
| WU2 | Node/template ownership, RED-first | same PR (`feat(components)`) | `pnpm exec vitest run tests/document-ownership.test.mts` | N/A — unit layer (happy-dom `new Window()`) | revert `shadow-template.mts` + `#createTabButtons`; delete test file |
| WU3 | Style lifecycle + port widening | same PR (`feat(utils)`) | `pnpm exec vitest run tests/editor-styles.test.mts` | N/A — unit layer | revert `editor-styles.mts`, `port.mts`, `prism-adapter.mts`, style-ensure lines; delete tests |
| WU4 | Real-browser adoption proof + README | same PR (`test(e2e)`, `docs`) | `pnpm exec playwright test tests-e2e/src-owner-document.spec.ts` | same command (offline, `:4174` static server) | delete spec + fixture; revert README section |

## Phase 1: WU1 — SDD Artifacts

- [ ] 1.1 Commit `proposal.md`, `specs/`, `design.md`, `tasks.md` under `openspec/changes/owner-document-adoption/` (`docs(sdd)`).
  - Test: `tasks.md` exists at that path. Harness: N/A — docs. Rollback: delete files. Review: Low.

## Phase 2: WU2 — Node/Template Ownership (RED-first)

- [ ] 2.1 **RED** — create `tests/document-ownership.test.mts`: happy-dom `new Window()` secondary document; assert tab-button and shadow-fragment `ownerDocument` is that document (spec: destination-document node ownership; scenario 2 unit half).
  - Test: `pnpm exec vitest run tests/document-ownership.test.mts` → fails (nodes born from global `document`). Harness: N/A — unit layer. Rollback: delete test file. Review: Medium (~130 lines).
- [ ] 2.2 **GREEN** — `src/components/shared/shadow-template.mts`: build the range via `shadowRoot.ownerDocument.createRange()`.
  - Test: same command → fragment-owner assertion passes. Harness: N/A — unit layer. Rollback: revert this factory; global-doc default preserved. Review: Low (~10 lines).
- [ ] 2.3 **GREEN** — `src/components/code-block/code-block.mts` `#createTabButtons`: `this.ownerDocument.createElement(...)`; full `pnpm test` stays green (scenario 1); commit `feat(components)`.
  - Test: focused file green + `pnpm test` green. Harness: N/A — unit layer. Rollback: revert method internals only. Review: Low (~20 lines).

## Phase 3: WU3 — Style Lifecycle + Port Widening

- [ ] 3.1 **RED** — create `tests/editor-styles.test.mts` (scenarios 1 no-arg `injectEditorStyles()`, 4 A→B→A idempotency, 6 missing `adoptedStyleSheets` → head `<style>`, no throw) and extend `tests/document-ownership.test.mts` (scenario 5 connect/disconnect/adopt churn dedup).
  - Test: `pnpm exec vitest run tests/editor-styles.test.mts tests/document-ownership.test.mts` → fails (no `target` param, no per-document state). Harness: N/A — unit layer. Rollback: delete/trim tests. Review: Medium (~150 lines).
- [ ] 3.2 **GREEN** — `src/utils/editor-styles.mts`: `injectEditorStyles(target?: Document)` with `target ?? document`, `WeakMap<Document, CSSStyleSheet | HTMLStyleElement>` state, target-realm `CSSStyleSheet`, try/catch `<style>` fallback (decisions a/c).
  - Test: scenarios 1/4/6 pass focused. Harness: N/A — unit layer. Rollback: revert file; `src/index.mts:7` call shape unchanged. Review: Medium (~60 lines).
- [ ] 3.3 **GREEN** — widen `createFallbackStyle(target?: Document)` in `src/highlighting/port.mts`; `src/highlighting/adapters/prism-adapter.mts` uses `target ?? document` (decision d).
  - Test: `pnpm run type-check` passes (source-compatible widening) + `pnpm test`. Harness: N/A — unit layer. Rollback: revert both files. Review: Low (~20 lines).
- [ ] 3.4 **GREEN** — `code-block.mts`/`code-tab.mts`: `injectEditorStyles(this.ownerDocument)` at end of `connectedCallback` + thin `adoptedCallback()`; `bindThemeErrorHandler` passes `this.ownerDocument`; commit `feat(utils)` (decision b).
  - Test: `pnpm test` → scenario 5 passes. Harness: N/A — unit layer. Rollback: revert style-ensure lines only; WU2 ownership untouched. Review: Medium (~45 lines).

## Phase 4: WU4 — Real-Browser Adoption Proof + Docs

- [ ] 4.1 Create `tests-e2e/fixtures/owner-document-adoption.html`: same-origin iframe importing the ESM bundle with classes registered in the iframe realm; bundled `js` grammar only (offline).
  - Test: N/A — fixture consumed by 4.2. Harness: served by Playwright `:4174` static webServer. Rollback: delete fixture. Review: Low (~60 lines).
- [ ] 4.2 Create `tests-e2e/src-owner-document.spec.ts` (offline, no `@online`): scenario 2 registry fallback proof + scenario 3 adopted A→B (render, click, `highlight-state`, selection, copy) + scenario 5 e2e pass.
  - Test: `pnpm exec playwright test tests-e2e/src-owner-document.spec.ts` → green. Harness: same command (real Chromium). Rollback: delete spec + fixture. Review: Medium (~90 lines).
- [ ] 4.3 `README.md`: add decision (e) support statement — same-origin + pre-registration recipe, cross-origin unsupported.
  - Test: `pnpm run lint` clean. Harness: N/A — docs. Rollback: revert README section. Review: Low (~20 lines).
- [ ] 4.4 Final gates: `pnpm run validate && pnpm run tsdown:build && pnpm test:e2e:offline` → exit 0; commit `test(e2e)`/`docs`.
  - Test: the gate commands. Harness: same. Rollback: N/A — verification only. Review: Low.
