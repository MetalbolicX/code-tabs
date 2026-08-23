# Proposal: Support owner-document rendering and element adoption

> Source plan: `plans/017-support-owner-document-adoption.md` (P2, effort M-L, risk MED).
> SDD change slug: `owner-document-adoption`. Branch: `feature/017-owner-document-adoption`.
> No runtime source is modified by this proposal.

## Intent

The components create nodes and install styles through the module realm's global
`document`. That is correct in the primary document but broken when an element
is created or adopted into another same-origin document (e.g., an iframe).
Make code-tabs document-aware so embedders can use it in secondary same-origin
documents without copy-pasting Tipviz's tooltip-specific implementation.

## Evidence (verified live)

- `src/components/code-block/code-block.mts:165` — tab buttons via global `document.createElement`.
- `src/components/shared/shadow-template.mts:31` — fragment via `document.createRange().createContextualFragment(...)` despite receiving the destination `ShadowRoot`.
- `src/utils/editor-styles.mts:41` — stylesheet installed into global `document.adoptedStyleSheets`.
- `src/highlighting/adapters/prism-adapter.mts:47` — fallback `<style>` via global `document.createElement`.
- `src/index.mts` — global registry registration + import-time style side effect.
- No `ownerDocument` usage and no `adoptedCallback` anywhere in `src/`.

## Scope

### In Scope

- SDD artifacts: proposal, delta spec, design, tasks for this change.
- Document-scoped node/template creation (`code-block.mts`, `shadow-template.mts`).
- Per-document editor-style lifecycle (`editor-styles.mts`), idempotent per `Document`.
- Prism adapter fallback style ownership (`prism-adapter.mts`).
- `src/index.mts` only if the approved design changes registration/style setup.
- Focused unit tests under `tests/`; one offline Playwright spec under `tests-e2e/` if happy-dom cannot prove adoption.
- `README.md` only if the public usage contract changes.

### Out of Scope

- Cross-origin iframes; custom-element registry or constructable-stylesheet polyfills.
- Prism grammar loading rework; sanitizer/template APIs; a generalized DI container for browser globals.

## Capabilities

### New Capabilities

- `document-ownership`: node creation, stylesheet installation, and adoption lifecycle scoped to the owning `Document`.

### Modified Capabilities

- None — no existing requirement changes; primary-document behavior must remain byte-identical.

## Approach

Use `this.ownerDocument` for component-owned nodes; derive fragment document from
`shadowRoot.ownerDocument`. Make `injectEditorStyles(target?: Document)` the public
primitive with the global document as backward-compatible default. Track style state
per document (candidate: `WeakSet<Document>` / `WeakMap<Document, CSSStyleSheet>` —
settled in design). Support contract limited to same-origin documents with matching
custom-element registration.

## Alternatives Considered

| Alternative | Why considered | Why not (provisional) |
|---|---|---|
| Keep global `document`, document limitation | Zero churn | Leaves iframe embedding broken — the actual problem |
| Consumer-explicit per-document style install only | Simplest components | Pushes lifecycle burden onto every consumer; design may still pick a hybrid |
| General browser-globals DI container | "Clean" abstraction | YAGNI — one concrete consumer; plan forbids it |

Final choice among design variants is deferred to the design phase.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/components/code-block/code-block.mts` | Modified | owner-document tab creation |
| `src/components/shared/shadow-template.mts` | Modified | fragment from `shadowRoot.ownerDocument` |
| `src/utils/editor-styles.mts` | Modified | per-document idempotent install |
| `src/highlighting/adapters/prism-adapter.mts` | Modified | fallback style ownership |
| `src/index.mts` | Possibly modified | only if design changes registration |
| `tests/`, `tests-e2e/` | New | ownership + adoption scenarios |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Destination realm lacks custom-element registration | Med | Same-origin support statement only; STOP if a polyfill would be required |
| Constructable stylesheet behavior diverges across environments | Med | Deterministic fallback defined in design; degrade without throwing |
| happy-dom cannot model adoption | Med | One offline Playwright fixture (same-origin iframe, `:4174` static server) |
| Breaking `injectEditorStyles()` or markup | Low | Backward-compatible optional target parameter; regression suites unchanged |
| Diff exceeds 400 changed lines | Low | Split into reviewable work units before apply |

## Rollback Plan

Revert work-unit commits in reverse order (docs/e2e → styles → node creation → SDD
artifacts). No runtime change lands until SDD verification passes, so the pre-change
state is always the last green commit on the feature branch.

## Dependencies

- Plan 015 recommended, not required.
- Test layers: vitest/happy-dom (`pnpm test`), Playwright offline (`pnpm test:e2e:offline`), gates `pnpm run validate`, `pnpm run tsdown:build`.

## Success Criteria

- [ ] No runtime DOM factory depends on global `document` when a destination owner is available.
- [ ] Styles install idempotently per document; no cross-document mutation.
- [ ] Connected component adopted Document A → B stays usable, styled, selectable, highlightable, copyable.
- [ ] Primary-document behavior and public API unchanged; all gates (`validate`, `test`, `tsdown:build`, `test:e2e:offline`) exit 0.
- [ ] No files outside approved SDD scope and `plans/README.md` modified.
