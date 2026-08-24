# code-tabs

> A reusable web component for building copyable, tabbed code examples with Prism-inspired styling.

## Why code-tabs

Technical writers, product marketers, and DevRel engineers often publish multi-language snippets inside marketing sites or documentation hubs where every `<` must be escaped and each sample needs copy, highlighting, and tab navigation. `code-tabs` solves that by rendering a polished, accessible tab list + Prism-themed snippet pane from plain `<template>` blocks, so you can drop readable HTML/HubL into a CMS without escaping tags and still ship copy-to-clipboard plus keyboard-ready tabs.

The library is authored as tiny, standards-based Web Components (`CodeBlock` + `CodeTab`) built with TypeScript and bundled with Vite so it runs wherever custom elements are supported. `tsdown` generates the public typings/docs, `prismjs` handles syntax highlighting, and the components lazy-load only the Prism languages you actually render, keeping the bundle lean for the kinds of content-heavy pages where this widget belongs.

## Overview

Importing the package registers the elements globally and injects editor-only styles via `injectEditorStyles`, so HubSpot-style content editors can see a readable placeholder without extra configuration. Each `<code-block>` manages a tab list, delegates focus, and exposes a `selectTab(index)` helper, while every `<code-tab>` dedents your `<template>` content, html-encodes it, renders a Prism-powered `<pre>`, and wires up a copy button with tooltip feedback.

## Installation

```
npm install code-tabs
```

Alternative package managers:

```
pnpm install code-tabs
# or
yarn add code-tabs
```

After installing, import and bundle it like any other ESM dependency:

```javascript
import { CodeBlock, CodeTab } from "code-tabs";

if (!window.customElements.get("code-block")) {
  window.customElements.define("code-tab", CodeTab);
  window.customElements.define("code-block", CodeBlock);
}
```

The entrypoint also calls `injectEditorStyles()` so page editors render a readable placeholder when `code-block` appears inside inline-edit mode.

## CDN Usage

### Using from a CDN

The prebuilt ESM bundle ships with Prism core and 21 common grammars as relative-URL chunks. Drop in `dist/index.mjs`; the 21 bundled languages work out of the box. Any other language from Prism's catalog of 297 grammars — Erlang, Elixir, Rust, and more — auto-fetches from cdnjs on first use. No import map, no global Prism, no configuration needed for the common case.

```html
<script type="module">
  import "https://cdn.jsdelivr.net/npm/code-tabs@latest/dist/index.mjs";
</script>
```

The 21 bundled grammars are `prism-{lang}.min-HASH.mjs` chunks. All other catalog languages are fetched from `https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/` on demand.

#### Opt-out and self-hosting

Disable auto-fetch entirely (CSP-locked or fully offline):

```js
import { setGrammarBaseUrl } from "https://cdn.jsdelivr.net/npm/code-tabs@latest/dist/index.mjs";
// or via the global:
window.codeTabs.setGrammarBaseUrl(null);
```

Point auto-fetch at your own CDN:

```js
setGrammarBaseUrl("https://my-cdn.example.com/components/");
// or:
window.codeTabs.setGrammarBaseUrl("https://my-cdn.example.com/components/");
```

If a fetch is blocked or fails, the tab renders as plain text with `highlight-state="unsupported"` and a `highlight-error` event is dispatched (see below). **Bounded retry** applies to catalog-language CDN failures: up to 3 attempts with a fixed 1 s delay between each attempt. After exhaustion, `highlight-state` becomes `"unsupported"` and no further automatic retries occur on the same page load.

#### Auto-discovery for custom grammars

For non-catalog language names that are safe (lowercase `a-z0-9` with optional hyphens, e.g. `elixir`, `brainfuck`, `pure-basic`), the loader probes the configured grammar base URL once when fetching is enabled. This allows private CDN setups without calling `registerLanguage` per grammar:

```js
// Host prism-{name}.min.js files that self-register on the Prism global
// e.g. a file containing: Prism.languages["my-lang"] = { /* tokens */ };

setGrammarBaseUrl("https://my-private-cdn.example.com/components/");
// No registerLanguage call needed — the loader probes once per safe name.
```

**Behavior:**
- One CDN probe per safe non-catalog name per session (negative cache prevents repeated probes).
- A failed probe (404, parse error, or grammar absence) is cached until `registerLanguage` is called for that name.
- `setGrammarBaseUrl(null)` opts out entirely — all non-catalog names return `catalog-miss` immediately.
- Names are restricted to `^[a-z0-9]+(?:-[a-z0-9]+)*$` — unsafe characters (spaces, path traversal, etc.) are rejected without network access.

#### Advanced: Global Prism + autoloader

Load Prism core and the official autoloader plugin from CDN alongside the component. Useful when you already run your own global Prism with an autoloader setup.

```html
<!-- Load Prism core and autoloader from cdnjs -->
<script src="https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/prism.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/plugins/autoloader/prism-autoloader.min.js" data-autoloader-path="https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/"></script>

<!-- Import code-tabs as an ES module -->
<script type="module">
  import "https://cdn.jsdelivr.net/npm/code-tabs@latest/dist/index.mjs";
</script>
```

#### Advanced: `registerLanguage` with URL imports

Register a custom grammar loader explicitly. The npm/bundler idiom — also works for CDN consumers who want precise control.

```html
<script type="module">
  import "https://cdn.jsdelivr.net/npm/code-tabs@latest/dist/index.mjs";
  import { registerLanguage } from "https://cdn.jsdelivr.net/npm/code-tabs@latest/dist/index.mjs";

  registerLanguage(
    "elixir",
    () => import("https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/components/prism-elixir.min.js")
  );
</script>
```

#### UMD

The prebuilt UMD bundle (`dist/index.umd.js`, ~120 KB) is fully self-contained — Prism core and all 21 grammars are inlined. Use it with a classic `<script>` tag.

## Usage

```html
<code-block alignment="center">
  <code-tab data-label="JavaScript" data-language="javascript">
    <template> console.log("Multiline example"); </template>
  </code-tab>
  <code-tab
    data-label="HubL"
    data-language="HubL"
    data-line-numbers="false"
    data-highlight="1,3"
  >
    <template> {% if user %} Hello {{ user.first_name }} {% endif %} </template>
  </code-tab>
</code-block>
```

Each `<code-tab>` must host a single `<template>` child. The component runs `extractCodeContent()` to dedent the snippet, trims leading/trailing breaks, and then calls `encodeHtml()` before rendering, so you can paste raw HTML or HubL without escaping angle brackets. Prism styles are applied via `prism-tomorrow` CSS, and `ensurePrismLanguage()` asynchronously loads the requested grammar (e.g., `HubL` is normalized to `jinja2`).

### `<code-block>` attributes

- `alignment` (`left` | `center` | `right`, default `left`): Aligns the tab list inside the header.
- `disabled`: When present, tab buttons, keyboard navigation, and each inner copy button are locked and annotated with `aria-disabled`.
- `selectTab(index: number)`: Public method that validates the index, ignores invalid values or the disabled state, updates `aria-selected`, and switches the visible panel.
- Custom properties such as `--tabs-border-color`, `--tabs-accent`, and others let you restyle the tab chrome without touching the shadow DOM.

### Same-Origin iframe Adoption

`code-tabs` supports same-origin documents (such as same-origin iframes) whose realm's `customElements` registry has `code-block`/`code-tab` registered **before** creation. The canonical recipe:

```html
<!-- In the parent page -->
<iframe src="/path/to/iframe.html"></iframe>

<!-- In iframe.html -->
<script type="module" src="/path/to/dist/index.mjs"></script>
```

Inside the iframe, import the same ESM bundle so the classes are registered in the iframe's realm. Styles are installed per-document (idempotent, GC-safe via `WeakMap`). Adopted style sheets (`CSSStyleSheet`) are used when available; a `<style>` fallback is injected into the document `head` otherwise.

**Cross-origin iframes are not supported** — they require a polyfill for `adoptedStyleSheets` and `customElements`, which is out of scope.

### `<code-tab>` attributes

- `data-label`: The text that populates the corresponding tab button.
- `data-language`: The Prism language identifier. Common aliases are normalized (`HubL` → `jinja2`, `sh` → `bash`, `c#` → `csharp`, etc.) and the loader automatically pulls the right Prism component.
- `data-line-numbers` (`true` | `false`, default is `true`): Controls whether the `line-numbers` class stays on the `<pre>`.
- `data-highlight`: Comma-separated line numbers (e.g., `"1,3-4"`) that are passed to the `data-line` attribute and highlighted by Prism plugins.
- `<template>` child: Required. The inner HTML is dedented and HTML-encoded before display so you can write tags as-is.
- `data-prism-supported`: Set to `"true"` or `"false"` after highlighting so your page can show a fallback notice if a grammar failed to load.
- The built-in copy button uses `navigator.clipboard` and displays temporary `"Copied"`/`"Copy failed"` tooltips managed by `setTimeout`.

### Programmatic API

- Call `codeBlockElement.selectTab(2)` to activate a specific snippet (common for editor controls or deep links).
- Listen for attribute changes (`alignment`, `disabled`) if you need to mirror the state in external controls.
- Inspect `codeTabElement.getAttribute("data-prism-supported")` to decide whether to render an additional warning or styling for unsupported languages.

### `highlight-error` event

When a grammar cannot be loaded, the `<code-tab>` element dispatches a `highlight-error` event (composed, non-bubbling) on the element itself. The `detail` object carries structured information about the failure:

```typescript
// Catalog miss — language is not in Prism's component catalog (permanent)
{ language: "my-lang", reason: "catalog-miss" }

// Fetch disabled — setGrammarBaseUrl(null) was called (no retry)
{ language: "my-lang", reason: "fetch-disabled" }

// Retry exhausted — CDN fetch failed 3 times with 1 s delay between attempts (WU3 bounded retry)
{ language: "my-lang", reason: "retry-exhausted", attempts: 3 }
```

Register a listener to surface user-facing messages or log telemetry:

```javascript
document.querySelectorAll("code-tab").forEach(tab => {
  tab.addEventListener("highlight-error", (e) => {
    const { language, reason, attempts } = e.detail;
    console.warn(`Highlight failed for "${language}": ${reason}`, { attempts });
  });
});
```

Note: `reason` is `"catalog-miss"` for languages not in Prism's catalog (this is permanent and will not retry). `reason: "retry-exhausted"` only occurs when the CDN fetch fails after the bounded retry schedule.

## Extending

### Adding grammars at runtime

The library ships with 21 pre-bundled Prism grammars. To add languages outside that set, call `registerLanguage` with a lazy import thunk:

```javascript
// npm-style import (bundle must include or resolve the path)
import { registerLanguage } from "code-tabs";
registerLanguage("elixir", () => import("prismjs/components/prism-elixir.min.js"));

// CDN-style import (works in environments that support URL imports)
registerLanguage(
  "elixir",
  () => import("https://cdn.jsdelivr.net/npm/prismjs@1.30.0/components/prism-elixir.min.js")
);
```

### Swapping the highlighting engine

`setHighlighter` replaces the active engine at runtime. The replacement must satisfy the `Highlighter` port:

```javascript
import { setHighlighter } from "code-tabs";

const highlight.jsAdapter = {
  highlight(code, lang) {
    // your hljs highlight call
    return hljs.highlight(code, { language: lang }).value;
  },
  themeUrl: null,
  createFallbackStyle() {
    return null;
  },
};

setHighlighter(highlight.jsAdapter);
```

Note: the adapter must assign the `language-<name>` class on the `<code>` element itself.

### Script-tag / UMD consumers

For `<script>` tags without ES module support, the same two functions are available on `window.codeTabs`:

```html
<script type="module">
  import "code-tabs";
  window.codeTabs.registerLanguage("elixir", () =>
    import("https://cdn.jsdelivr.net/npm/prismjs@1.30.0/components/prism-elixir.min.js")
  );
</script>
```

## Features

1. Accessible tab handling with keyboard support, `aria-*` roles, focus management, and guard rails for the disabled state.
2. Copy-to-clipboard control with live tooltip feedback and a fallback label (`"Copy failed"`) when the Clipboard API rejects.
3. Automatic dedenting + HTML encoding of the `<template>` payload via `extractCodeContent()`/`encodeHtml()` so you no longer need to manually escape `<`/`>` inside your CMS payloads.
4. Prism-based syntax highlighting that lazy-loads the required language components (`ensurePrismLanguage()` walks the dependency graph and caches the load result) and gracefully falls back to `language-none` when a grammar is missing. CDN fetch failures use **bounded retry** (3 attempts, 1 s fixed delay) before marking the grammar unavailable; the `highlight-error` event carries structured `{language, reason, attempts?}` detail.
5. A small set of CSS custom properties (`--tabs-*`) plus the `injectEditorStyles()` helper to keep marketing editors from seeing a blank embed.

## Development

```sh
npm run dev
npm run build
npm run lint
npm run tsdown:build
```

## Limitations

- The bundle injects the Prism Tomorrow theme via CDN but it still depends on the `prismjs` runtime being in scope. When authoring for environments without dynamic imports, you may need to prebundle the Prism components you need.
- Languages that Prism does not ship (or that fail to load) render as plain text, and `data-prism-supported="false"` is set so you can surface a message if desired.

## License

MIT (see [LICENSE](LICENSE)).
