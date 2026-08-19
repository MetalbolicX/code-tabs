# Delta for grammar-load-failure

Delta spec for change `resilient-grammar-fetching`. No prior capability spec exists; all requirements are ADDED. Public event detail remains additive: `{ language }` SHALL remain present on `highlight-error`.

## ADDED Requirements

### Requirement: Catalog-miss immediate negative cache

The grammar loader SHALL check language catalog membership before any network access and SHALL permanently cache a catalog miss as `unsupported` without attempting a fetch or scheduling a retry.

#### Scenario: Unknown language never fetches

- GIVEN a canonical language absent from the grammar catalog
- WHEN highlighting is requested for that language
- THEN the loader SHALL return `unsupported` immediately
- AND SHALL NOT issue any network request or retry

#### Scenario: Catalog miss is stable across calls

- GIVEN a language previously classified `unsupported` via catalog miss
- WHEN highlighting is requested again
- THEN the cached `unsupported` result SHALL be returned without re-checking the network

### Requirement: Transient versus permanent failure classification

The loader SHALL classify every load outcome into a discriminated result distinguishing permanent catalog misses from transient fetch/import failures, and SHALL NOT add transient failures to the permanent unsupported cache.

#### Scenario: Fetch rejection is transient

- GIVEN a catalog-listed language
- WHEN the dynamic import rejects due to a network or CDN error
- THEN the outcome SHALL be classified as transient
- AND the language SHALL NOT enter the permanent unsupported cache

### Requirement: In-flight deduplication

The loader SHALL maintain at most one in-flight load or retry operation per canonical language key, and concurrent callers SHALL share that single operation.

#### Scenario: Concurrent requests share one operation

- GIVEN two components request the same canonical language concurrently
- WHEN the first load is in flight
- THEN the second caller SHALL await the same in-flight promise
- AND exactly one network import SHALL be issued

### Requirement: Bounded retry policy

Transient failures SHALL be retried with a fixed, bounded policy using platform timers: an explicit maximum attempt count and explicit fixed delays between attempts, both deterministically testable with fake timers.

#### Scenario: Retries follow the fixed schedule

- GIVEN a transient failure on a catalog-listed language
- WHEN time advances per the configured delay schedule
- THEN the loader SHALL re-attempt the import once per scheduled delay
- AND SHALL stop after the fixed maximum attempt count

### Requirement: Eventual success

A transient failure that recovers before the attempt budget is exhausted SHALL resolve to `loaded`, and all deduplicated waiters SHALL observe the successful result.

#### Scenario: Retry succeeds on a later attempt

- GIVEN a language whose first import attempt failed transiently
- WHEN a scheduled retry succeeds
- THEN the outcome SHALL be `loaded`, highlighting SHALL proceed
- AND no `highlight-error` SHALL be emitted for that language

### Requirement: Exhaustion with stable state and additive event detail

When the attempt budget is exhausted, the loader SHALL settle the language into a stable terminal state and the component SHALL emit `highlight-error` with additive detail that preserves `{ language }` and distinguishes the terminal cause.

#### Scenario: Exhaustion emits enriched error

- GIVEN a language whose retries are exhausted
- WHEN the final attempt fails
- THEN the component SHALL emit a composed `highlight-error`
- AND the detail SHALL contain `language` plus additional fields identifying the terminal cause

#### Scenario: Terminal DOM state remains compatible

- GIVEN retry exhaustion for a language
- WHEN the component renders its terminal state
- THEN `highlight-state` SHALL remain `"unsupported"` for backward compatibility

### Requirement: Disabling remote fetch

Calling `setGrammarBaseUrl(null)` SHALL disable remote grammar fetching entirely; catalog-listed languages SHALL resolve as unavailable without any network request and without scheduling retries.

#### Scenario: Null base URL suppresses fetch and retry

- GIVEN the grammar base URL has been set to `null`
- WHEN highlighting is requested for a catalog-listed language
- THEN the loader SHALL NOT fetch and SHALL NOT schedule retries
- AND the outcome SHALL be terminal without transient state

### Requirement: Base URL change invalidation

Changing the grammar base URL to a new non-null value SHALL invalidate URL-specific transient state, in-flight operations, and scheduled retries, so stale work SHALL NOT overwrite the new configuration's results.

#### Scenario: Stale retry cannot commit after URL change

- GIVEN a scheduled retry pending under base URL A
- WHEN the base URL is changed to B
- THEN the pending retry SHALL be cancelled or its result discarded
- AND subsequent loads SHALL use base URL B exclusively
