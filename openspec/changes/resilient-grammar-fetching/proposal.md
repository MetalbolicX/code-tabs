# Proposal: Resilient grammar fetching — distinguish transient CDN failures from unsupported languages

> Source plan: `plans/018-design-resilient-grammar-fetching.md` (P2, effort M, risk MED).
> SDD change slug: `resilient-grammar-fetching`. Branch: `feature/018-resilient-grammar-fetching`.
> No runtime source is modified by this proposal.

## Intent

The runtime CDN grammar loader collapses every load failure — network hiccup or
genuinely unknown syntax — into a single `"unsupported"` result stored in a
permanent negative cache. One transient fetch failure therefore blocks the
language until the consumer changes the grammar base URL or manually registers
a grammar, and `highlight-error` detail (`{ language }` only) gives consumers
no way to distinguish "unknown syntax" from "recoverable fetch problem".
Define a deterministic failure/retry state machine: catalog misses stay
permanently unsupported, transient failures get bounded retry, and the public
state/event contract becomes observable and backward-compatible.

## Evidence (verified live)

- `src/utils/prism-language-loader.mts:8` — `PrismLoadResult = "loaded" | "unsupported"`; no transient state exists.
- `src/utils/prism-language-loader.mts:107` — `unsupportedLanguages: Set<string>` is the single permanent negative cache.
- `src/utils/prism-language-loader.mts:412-415` — any failed or throwing load adds the canonical language to `unsupportedLanguages`.
- `src/utils/prism-language-loader.mts:249-252` — `setGrammarBaseUrl` clears the whole negative cache; only escape hatch for transient failures.
- `src/utils/prism-cdn-loader.mts:34-38,50` — `isCatalogLanguage` already distinguishes catalog misses before import, but that distinction is lost after a failed load.
- `src/components/code-tab/code-tab.mts:117-131` — every non-highlighted outcome maps to `highlight-state="unsupported"` and emits composed, non-bubbling `highlight-error` with detail `{ language }` only.
- `tests-e2e/cdn-auto-fetch.spec.ts` — `@online` Erlang smoke test with up to 20 s wait on external CDN timing; not a deterministic failure oracle.

## Scope

### In Scope

- SDD artifacts: proposal, delta spec, design, tasks for this change, including a state-transition table (catalog miss, disabled fetch, in-flight, transient failure, retry, success, exhaustion, base-URL change, manual registration).
- `src/utils/prism-language-loader.mts` — failure classification, in-flight deduplication per canonical language, bounded retry policy.
- `src/utils/prism-cdn-loader.mts` — only if it must expose catalog/fetch status.
- `src/components/code-tab/code-tab.mts` — DOM state and additive `highlight-error.detail` integration.
- `src/highlighting/grammar-events.mts` — only if the approved event flow changes.
- Focused unit tests under `tests/` (fake timers, mocked thunks); deterministic offline Playwright fixture for failure-then-success.
- `README.md` — public retry/state/event semantics.

### Out of Scope

- Service workers, persistent browser caches, offline grammar bundles.
- Retrying unknown/catalog-missing languages; unbounded retries.
- A new network-client or retry dependency; changing CDN provider or version.
- Making the live-CDN online test the behavioral acceptance gate.

## Capabilities

### New Capabilities

- `resilient-grammar-fetching`: classification of grammar load outcomes, bounded transient retry, in-flight deduplication, and the public state/event contract for terminal outcomes.

### Modified Capabilities

- None — no existing requirement specs change; `openspec/specs/` has no prior capability to delta against.

## Approach

Introduce a discriminated loader outcome (e.g. `loaded | unsupported | unavailable`)
so catalog misses stay permanently cached while fetch/import rejections become
transient state owned by the loader. Share one in-flight promise per canonical
language key. Apply the smallest bounded retry policy (fixed attempts/delays,
platform timers, fake-timer testable). Keep `highlight-state="unsupported"` DOM
compatibility unless design proves an additive state is safe; enrich
`highlight-error.detail` additively, preserving `{ language }` and
`composed: true`. Manual `registerPrismGrammar` and `setGrammarBaseUrl` changes
invalidate stale transient work. Strict TDD per approved state transition.

## Alternatives Considered

| Alternative | Why considered | Why not (provisional) |
|---|---|---|
| Blind retry loop on the existing boolean loader | Minimal diff | Encodes arbitrary timing, risks request storms/duplicate imports; plan forbids it |
| Status strings instead of a discriminated union | Backward compatible shape | Cannot represent catalog-miss vs transient vs disabled; plan explicitly warns against it |
| New `highlight-state="unavailable"` DOM value | Perfect observability | Breaks consumers keying on `"unsupported"`; additive event detail is safer — settled in design |
| Configurable retry count/backoff | Flexibility | YAGNI — plan requires smallest bounded policy until a concrete consumer need exists |
| Online Playwright test as primary proof | Mirrors real CDN | External timing is non-deterministic; stays a smoke test only |

Final choices among design variants are deferred to the design phase.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/utils/prism-language-loader.mts` | Modified | outcome classification, dedup, bounded retry |
| `src/utils/prism-cdn-loader.mts` | Possibly modified | expose catalog/fetch status |
| `src/components/code-tab/code-tab.mts` | Modified | terminal DOM state + additive event detail |
| `src/highlighting/grammar-events.mts` | Possibly modified | only if event flow changes |
| `tests/`, `tests-e2e/` | New/Modified | fake-timer retry tests, offline failure-then-success fixture |
| `README.md` | Modified | retry/state/event contract docs |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Backward-compat conflict between DOM state and event semantics | Med | Additive detail, keep `"unsupported"` default; STOP if unresolvable (plan STOP condition) |
| Retry re-executes side-effectful grammar code | Med | Prism grammars register idempotently; verify in design, STOP if not provable |
| Stale retries overwrite base-URL change or manual registration | Med | Cancellation/invalidation token settled in design; tested with fake timers |
| Dynamic import cannot be deterministically intercepted in Chromium | Med | Playwright route fulfillment/abort with CORS headers; STOP if impossible |
| Request storms from concurrent tabs | Low | One in-flight promise + one retry schedule per canonical key |
| Diff exceeds 400 changed lines | Low | Split into the plan's four reviewable work units before apply |

## Rollback Plan

Revert work-unit commits in reverse order (docs/e2e → component integration →
retry policy → loader classification → SDD artifacts). No runtime change lands
until SDD verification passes, so the pre-change state is always the last green
commit on the feature branch.

## Dependencies

- Depends on plan 014 (runtime grammar auto-fetch); plan 015 recommended.
- No new runtime dependencies — retries use platform timers only.
- Test layers: `pnpm test` (vitest/happy-dom), `pnpm test:e2e:offline`, `pnpm run validate`; online spec is a non-blocking smoke diagnostic.

## Success Criteria

- [ ] Unknown languages never trigger network or retry; transient failures never enter the permanent unsupported cache.
- [ ] Concurrent callers share one in-flight/retry operation per canonical language.
- [ ] Retry count and delays are bounded, fixed, and deterministically tested with fake timers.
- [ ] Public state/event changes are additive and backward-compatible; `{ language }` detail remains valid.
- [ ] Registration and base-URL changes safely invalidate stale work.
- [ ] Unit suite, `pnpm run validate`, SDD verification, and offline E2E pass; online CDN spec remains a smoke test.
- [ ] Only approved SDD scope and `plans/README.md` are modified.
