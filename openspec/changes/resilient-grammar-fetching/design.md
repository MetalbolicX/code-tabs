# Design: Resilient grammar fetching

## Technical Approach

Turn `ensurePrismLanguage` into a per-canonical-language state machine owning classification, one shared in-flight operation with its bounded retry schedule, and generation-based invalidation. `prism-cdn-loader.mts` is unchanged — its exports already expose catalog/fetch status. The highlighting port carries the failure reason to `<code-tab>`, which keeps `highlight-state="unsupported"` and enriches `highlight-error.detail` additively. Dependency trees route each required language through the same operations.

## Architecture Decisions

| # | Decision | Choice | Rejected | Rationale |
|---|---|---|---|---|
| a | Loader result | Discriminated union `GrammarLoadResult` (below) | Plain string union; separate metadata channel | Status strings cannot carry reason/attempts; one value classifies all three causes. Not public — only `highlight-state`/`highlight-error` are contract |
| b | Retry policy | `MAX_ATTEMPTS = 3` total imports, fixed `RETRY_DELAY_MS = 1000`, `setTimeout` | Configurable backoff; unbounded | Smallest bounded policy; fixed delays are fake-timer deterministic; configurability is YAGNI |
| c | Terminal DOM state | Retain `highlight-state="unsupported"`; no new attributes | New `"unavailable"` value | Spec mandates DOM compatibility; cause travels in event detail |
| d | Event detail | Additive `{ language, reason, attempts? }` | New event name; breaking shape | `{ language }` stays valid; `composed: true`, `bubbles: false`; one event per cycle |
| e | State ownership | Module-level `Map<canonical, Promise>` in-flight plus `Map<canonical, number>` generations; keys via existing `resolveLanguage` | Component-owned; global epoch | Concurrent tabs share one promise and schedule; per-language generations avoid collateral invalidation |
| f | Manual registration | `registerPrismGrammar` canonicalizes name, stores thunk, deletes permanent-cache entry, bumps that language's generation, notifies | Cache-clear only | The bump discards pending stale retries without a public cancellation API; notify drives re-highlight |

## State-Transition Table

Canonical language L:

| Current | Event | Next | Observable |
|---|---|---|---|
| idle | request; L core/registered | loaded | immediate, no network |
| idle | request; L not in catalog | unsupported (permanent) | no fetch, no retry |
| idle | request; catalog + `baseUrl === null` | unavailable (fetch-disabled) | no fetch, no retry |
| idle | request; catalog + fetch on | in-flight | one import |
| in-flight | concurrent request, same canonical | in-flight | awaits same promise; no new import |
| in-flight | import resolves | loaded | all waiters see loaded |
| in-flight | import rejects; attempts < 3 | waiting | retry scheduled at fixed delay |
| waiting | delay elapses; generation unchanged | in-flight | one re-import |
| waiting | rejects; attempts = 3 | unavailable (retry-exhausted) | never enters permanent cache |
| any active | generation bump (base-URL change / manual registration) | discarded | stale result dropped; in-flight entry removed |
| unsupported | `registerPrismGrammar(L)` | idle | cache cleared; notify |
| unavailable | later request | in-flight | fresh bounded schedule; exhaustion not cached |

Safety: retries re-execute only imports that rejected — failed grammar code never ran, so no double side effects.

## Data Flow

    code-tab ─▶ port.highlight ─▶ ensurePrismLanguage ─▶ in-flight op (retry loop)
        ▲                                                    │
        └── highlight-state / highlight-error(detail) ◀── GrammarLoadResult

## File Changes

| File | Action | Description |
|---|---|---|
| `src/utils/prism-language-loader.mts` | Modify | `GrammarLoadResult`, classification, in-flight map, generations, retry loop, canonical registration; stop memoizing CDN thunks so base-URL changes rebuild URLs |
| `src/highlighting/port.mts` | Modify | `highlight()` returns `{ outcome: "highlighted" } \| { outcome: "unsupported"; reason }` |
| `src/highlighting/adapters/prism-adapter.mts` | Modify | map `GrammarLoadResult` to the port result |
| `src/components/code-tab/code-tab.mts` | Modify | additive `highlight-error.detail` |
| `tests/prism-language-resilience.test.mts` | Create | classification, dedup, retry (fake timers, mocked thunks) |
| `tests/code-tab.test.mts` | Modify | enriched-detail assertions |
| `tests-e2e/grammar-resilience.spec.ts` + fixture | Create | offline route abort→fulfill failure-then-success |
| `README.md` | Modify | retry/state/event contract |

Unchanged: `prism-cdn-loader.mts`, `grammar-events.mts`, `tests-e2e/cdn-auto-fetch.spec.ts` (`@online` smoke).

## Interfaces

```typescript
type GrammarFailureReason = "catalog-miss" | "fetch-disabled" | "retry-exhausted";

type GrammarLoadResult =
  | { status: "loaded" }
  | { status: "unsupported"; reason: "catalog-miss" }
  | { status: "unavailable"; reason: "fetch-disabled" | "retry-exhausted"; attempts: number };

// highlight-error detail (additive; language preserved)
interface HighlightErrorDetail {
  language: string;
  reason: GrammarFailureReason;
  attempts?: number; // only for retry-exhausted
}
```

Constants `MAX_ATTEMPTS = 3` and `RETRY_DELAY_MS = 1000` stay module-private.

## Testing Strategy — scenario → layer

| Spec scenario | Layer |
|---|---|
| Unknown language never fetches / stable across calls | Vitest — mocked thunks, import-count asserts |
| Fetch rejection is transient, not permanent | Vitest |
| Concurrent requests share one operation | Vitest — import count === 1 |
| Retries follow the fixed schedule | Vitest + `vi.useFakeTimers` |
| Retry succeeds later / no error event | Vitest fake timers + code-tab |
| Exhaustion emits enriched error; DOM stays `unsupported` | Vitest code-tab |
| Null base URL suppresses fetch and retry | Vitest |
| URL-change invalidation; manual registration during backoff | Vitest fake timers |
| Failure-then-success via real dynamic import | Playwright offline — route abort→fulfill with CORS headers |
| Live CDN Erlang | Playwright `@online` smoke (non-blocking) |

## Threat Matrix

N/A — no routing, shell, subprocess, VCS/PR automation, executable-file classification, or process-integration boundary.

## Migration / Rollout — Delivery Strategy

No migration. Branch `feature/018-resilient-grammar-fetching`; strict TDD per approved transition; tests committed with each behavior. Work units:

1. `docs(sdd): add resilient grammar fetching SDD artifacts` — this change.
2. `feat(highlighting): classify grammar load failures` — classification + dedup + unit tests.
3. `fix(highlighting): retry transient grammar fetch failures` — retry policy + fake-timer tests.
4. `feat(highlighting): surface grammar failure cause` — port/component detail, offline e2e, README.

Forecast: ~650–800 authored lines (loader ~200, port/adapter/component ~80, unit tests ~300, e2e ~120, README ~40).

`Decision needed before apply: Yes`
`Chained PRs recommended: Yes`
`400-line budget risk: High`

PR slices map 1:1 to work units; each has clear start/finish, verification, and a reversible commit.

## Open Questions

None.
