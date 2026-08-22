<!-- Provenance: owner-document-adoption | plan 017: plans/017-support-owner-document-adoption.md -->
# Delta for Document Ownership

> Change: `owner-document-adoption` — source plan `plans/017-support-owner-document-adoption.md`.
> New capability: node creation, stylesheet installation, and adoption lifecycle scoped to the owning `Document`.

## ADDED Requirements

### Requirement: Primary-document backward compatibility

A component created and connected in the primary (module-realm) document SHALL behave exactly as before this change: identical shadow markup, keyboard behavior, public API, and style installation. The global `document` MAY remain only as the backward-compatible default when no destination owner is available.

#### Scenario: Primary-document creation unchanged

- GIVEN code-tabs is registered in the primary document
- WHEN a component is created and connected in the primary document
- THEN all internal nodes, styles, and behavior SHALL match the pre-change behavior
- AND the existing public API (including `injectEditorStyles()` with no arguments) SHALL remain valid

### Requirement: Destination-document node ownership

When a component is created directly in a same-origin secondary document (e.g., an iframe's document) where its custom-element registration exists, the component SHALL create all internal nodes (tab buttons, shadow-template fragments, fallback style elements) through that destination document, not the module-realm global `document`.

#### Scenario: Direct creation in a same-origin iframe document

- GIVEN the component is registered in a same-origin iframe document's realm
- WHEN a component is created and connected in that iframe document
- THEN every internal node SHALL have the iframe document as its `ownerDocument`
- AND fragment creation SHALL derive from `shadowRoot.ownerDocument`

### Requirement: Adoption lifecycle across same-origin documents

A connected component adopted from Document A to Document B SHALL remain usable: styled, selectable, highlightable, and copyable. Adoption SHALL be treated as a lifecycle boundary (e.g., via `adoptedCallback` or equivalent) that ensures styles and nodes are owned by Document B.

#### Scenario: Adopted component stays fully functional

- GIVEN a connected, styled component in Document A
- WHEN the component is adopted into same-origin Document B and connected
- THEN the component SHALL render, highlight, support text selection, and copy content in Document B
- AND no functionality SHALL depend on Document A remaining alive

### Requirement: Per-document idempotent style installation

Editor-style installation SHALL be idempotent per `Document`. Installing styles into one document SHALL NOT mutate another document's stylesheet list. Style state SHALL be tracked per document (e.g., `WeakSet<Document>` or `WeakMap<Document, CSSStyleSheet>`; the exact structure is settled in design).

#### Scenario: Independent installation in two documents

- GIVEN Documents A and B in the same origin
- WHEN styles are installed into A, then into B, then into A again
- THEN each document's stylesheet list SHALL contain the editor styles exactly once
- AND installing into B SHALL NOT change A's stylesheet list

### Requirement: No duplicated state across lifecycle churn

Repeated connect, disconnect, and adopt cycles SHALL NOT duplicate event listeners or styles in any document.

#### Scenario: Repeated adopt/disconnect cycles

- GIVEN a component that has been adopted between Documents A and B multiple times
- WHEN the component is connected again in Document B
- THEN there SHALL be exactly one set of listeners and one style installation per document
- AND prior duplicates SHALL NOT accumulate

### Requirement: Graceful degradation without constructable stylesheets

In environments where `adoptedStyleSheets` is unavailable, the library SHALL degrade to a deterministic fallback (e.g., a document-owned `<style>` element) without throwing solely because of that unavailability.

#### Scenario: Degraded environment still renders

- GIVEN a document whose `adoptedStyleSheets` API is unavailable
- WHEN a component is connected and styles are installed
- THEN styling SHALL apply via the defined fallback
- AND no exception SHALL be thrown due to missing `adoptedStyleSheets`
