# Tasks: Resilient grammar fetching

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | 650–800 (loader ~200, port/adapter/component ~80, unit tests ~300, e2e ~120, README ~40) |
| 400-line budget risk | High |
| Chained PRs recommended | Yes |
| Suggested split | PR 1 → PR 2 → PR 3 → PR 4 (maps 1:1 to design work units) |
| Delivery strategy | ask-on-risk |
| Chain strategy | feature-branch-chain |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: feature-branch-chain
400-line budget risk: High

### Suggested Work Units

| Unit | Goal | Base → Likely PR | Focused test command | Runtime harness | Rollback boundary |
|------|------|------------------|----------------------|-----------------|-------------------|
| 1 | SDD artifacts complete | `feature/018-resilient-grammar-fetching` → PR 1 | N/A (docs-only; expect 4 files under change dir) | N/A (docs-only, no runtime surface) | Revert docs commit |
| 2 | Classification + in-flight dedup | PR 1 branch → PR 2 | `npx vitest run tests/prism-language-resilience.test.mts` → green | N/A (internal loader behavior; browser path proven in Unit 3) | Revert loader+test commit; prior contract restorable |
| 3 | Bounded retry + invalidation + offline e2e | PR 2 branch → PR 3 | `npx vitest run tests/prism-language-resilience.test.mts` → green | `pnpm exec playwright test tests-e2e/grammar-resilience.spec.ts` | Revert retry commit; Unit 2 classification intact |
| 4 | Port/component detail + README | PR 3 branch → PR 4 | `npx vitest run tests/code-tab.test.mts` → green | `pnpm test:e2e:offline` | Revert integration commit; loader untouched |

## Phase 1: SDD Artifacts (PR 1)

- [ ] 1.1 Commit `tasks.md` alongside proposal/spec/design as `docs(sdd): add resilient grammar fetching SDD artifacts` on `feature/018-resilient-grammar-fetching`.

## Phase 2: Classification + In-Flight Dedup (PR 2)

- [ ] 2.1 RED+GREEN catalog-miss: in new `tests/prism-language-resilience.test.mts`, unknown language returns `{status:"unsupported",reason:"catalog-miss"}` with import count 0 and cached stability; implement `GrammarLoadResult` union + catalog-first check in `src/utils/prism-language-loader.mts`.
- [ ] 2.2 RED+GREEN fetch-disabled: `setGrammarBaseUrl(null)` resolves `{status:"unavailable",reason:"fetch-disabled"}` with no import and no scheduled retry.
- [ ] 2.3 RED+GREEN transient classification: mocked-thunk rejection never enters `unsupportedLanguages`; permanent cache reserved for catalog-miss; stop memoizing CDN thunks so base-URL changes rebuild URLs.
- [ ] 2.4 RED+GREEN in-flight dedup: two concurrent `ensurePrismLanguage` calls share one `Map<canonical, Promise>` entry keyed via `resolveLanguage`; import count === 1; both waiters observe the same result.

## Phase 3: Bounded Retry + Invalidation + Offline E2E (PR 3)

- [ ] 3.1 RED+GREEN fixed schedule: with `vi.useFakeTimers`, rejection retries once per `RETRY_DELAY_MS=1000`, stops at `MAX_ATTEMPTS=3` total imports, settles `{status:"unavailable",reason:"retry-exhausted",attempts:3}`; constants module-private.
- [ ] 3.2 RED+GREEN eventual success: fail-then-succeed resolves `loaded`; all deduplicated waiters observe it; exhaustion never caches permanently — a later request starts a fresh schedule.
- [ ] 3.3 RED+GREEN generation invalidation: `Map<canonical, number>` generations; `setGrammarBaseUrl(newUrl)` and `registerPrismGrammar` bump the language generation, drop in-flight entries, discard stale retry commits; manual registration during backoff clears the cache entry and notifies.
- [ ] 3.4 Offline e2e: create `tests-e2e/grammar-resilience.spec.ts` + `tests-e2e/fixtures/grammar-resilience.html`; Playwright `route.abort()` then `route.fulfill()` (CORS headers) on the grammar URL; assert highlighting recovers after fulfill.

## Phase 4: Port/Component Integration + README (PR 4)

- [ ] 4.1 RED+GREEN port outcome: `src/highlighting/port.mts` `highlight()` returns `{outcome:"highlighted"} | {outcome:"unsupported";reason}`; map `GrammarLoadResult` in `src/highlighting/adapters/prism-adapter.mts`; update `tests/prism-adapter.test.mts`, `tests/highlighting.test.mts`.
- [ ] 4.2 RED+GREEN additive detail: `src/components/code-tab/code-tab.mts` emits composed non-bubbling `highlight-error` with `{language, reason, attempts?}` on terminal outcomes only; `highlight-state` stays `"unsupported"`; update `tests/code-tab.test.mts`.
- [ ] 4.3 E2E exhaustion assertions: extend the resilience spec — persistent abort yields `detail.reason === "retry-exhausted"`, `attempts === 3`, DOM `highlight-state="unsupported"`.
- [ ] 4.4 README: document states, bounded retry semantics (3 attempts / 1s fixed, non-configurable), event detail fields, base-URL and manual-registration invalidation.

## Phase 5: Verification (pre-merge gate, no PR)

- [ ] 5.1 Run `pnpm run validate` → lint + type-check + coverage non-regression all green.
- [ ] 5.2 Run `pnpm test:e2e:offline` → full offline suite green.
- [ ] 5.3 Optional non-blocking smoke: `pnpm exec playwright test --grep @online` (Erlang CDN diagnostic only).

## Per-Task Execution Contract

| Task | Focused test (→ expected) | Runtime harness | Rollback boundary | Δ lines |
|------|---------------------------|-----------------|-------------------|---------|
| 1.1 | N/A (docs) → 4 artifact files present | N/A (docs-only) | Revert docs commit | ~490 (markdown, low density) |
| 2.1 | `npx vitest run tests/prism-language-resilience.test.mts -t "catalog"` → green (RED first) | N/A (no user-visible surface yet) | Revert test+loader hunks; callers untouched | ~70 |
| 2.2 | `... -t "fetch-disabled"` → green | N/A (see 3.4) | Revert single-classification hunk | ~30 |
| 2.3 | `... -t "transient"` → green | N/A (see 3.4) | Revert cache-scope hunk; catalog-miss caching kept | ~60 |
| 2.4 | `... -t "concurrent"` → green | N/A (see 3.4) | Revert dedup map; sequential loads still correct | ~55 |
| 3.1 | `... -t "schedule"` → green under fake timers | N/A — fake timers are deterministic; real import proven by 3.4 | Revert retry loop; single-attempt loads still work | ~110 |
| 3.2 | `... -t "eventual"` → green | N/A (see 3.4) | Revert waiter-fanout hunk | ~50 |
| 3.3 | `... -t "invalidation"` → green | N/A (see 3.4) | Revert generation map; Unit 2 behavior intact | ~90 |
| 3.4 | `pnpm exec playwright test tests-e2e/grammar-resilience.spec.ts` → 1 passed | Same command (real Chromium, route abort→fulfill) | Delete spec+fixture; unit suite unaffected | ~120 |
| 4.1 | `npx vitest run tests/prism-adapter.test.mts tests/highlighting.test.mts` → green | N/A (covered by 4.3) | Revert port/adapter commit | ~70 |
| 4.2 | `npx vitest run tests/code-tab.test.mts` → green | `pnpm run dev` + DevTools network block → inspect detail | Revert component commit; loader unaffected | ~90 |
| 4.3 | `pnpm exec playwright test tests-e2e/grammar-resilience.spec.ts` → 2 passed | Same command (real Chromium) | Revert spec extension only | ~40 |
| 4.4 | N/A (docs) → README section present; `pnpm run lint` still green | N/A (docs-only) | Revert README hunk | ~40 |
| 5.1 | `pnpm run validate` → exit 0 | Same command | N/A (gate only) | 0 |
| 5.2 | `pnpm test:e2e:offline` → all green | Same command | N/A (gate only) | 0 |
| 5.3 | `pnpm exec playwright test --grep @online` → smoke, non-blocking | Same command | N/A (diagnostic only) | 0 |

Threat matrix: N/A per design — no RED-test tasks required from it.
