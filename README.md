# code-tabs

> A reusable web component for building copyable, tabbed code examples with Prism-inspired styling.

## Overview

`code-tabs` exports two custom elements (`<code-block>` + `<code-tab>`) that bundle accessibility, copy-to-clipboard, and line-number controls into a single, embeddable component. The `code-block` manages the tab list while each `code-tab` renders a single snippet, keeps the source text safe via a `<template>` child, and exposes lightweight tooling for line highlighting, language hints, and copy feedback.

## Installation

```
npm install code-tabs
```

Alternative package managers:

```
pnpm install code-tabs
# or
npm install code-tabs && yarn add code-tabs
```

After installing, import and bundle it like any other ESM dependency:

```javascript
import { CodeBlock, CodeTab } from "code-tabs";

// Bundlers automatically register the components, but you can guard:
if (!window.customElements.get("code-block")) {
  window.customElements.define("code-tab", CodeTab);
  window.customElements.define("code-block", CodeBlock);
}
```

The `code-tabs` entrypoint also calls `injectEditorStyles` to help HubSpot-style page editors render a readable placeholder when the component is dragged into a canvas.

## CDN Usage

You can drop `code-tabs` straight into any page by loading the bundled module from a CDN:

```html
<script type="module">
  import "https://cdn.jsdelivr.net/npm/code-tabs@latest/dist/index.mjs";
</script>
```

The module registers both custom elements on `window`, so no further scripting is needed beyond mounting `<code-block>` markup.

## Usage

```html
<code-block alignment="center">
  <code-tab data-label="JavaScript" data-language="javascript">
    <template>
      console.log("Multiline example");
    </template>
  </code-tab>
  <code-tab data-label="HubL" data-language="HubL" data-line-numbers="false" data-highlight="1,3">
    <template>
      {% if user %}
        Hello {{ user.first_name }}
      {% endif %}
    </template>
  </code-tab>
</code-block>
```

### `<code-block>` attributes

- `alignment` (`left` | `center` | `right`): Controls how the tab buttons stack inside the tablist.
- `disabled`: When present, locks the tabs and disables the inner copy button and keyboard navigation.
- Each tab list button derives its label from the child `<code-tab>` `data-label` attribute.

### `<code-tab>` attributes

- `data-language`: Passed through to Prism classes (the string is lowercased and `HubL` becomes `jinja2`).
- `data-line-numbers` (`true` | `false`, default is `true` internally and just drops the `line-numbers` class when set to `false`).
- `data-highlight`: A comma-separated list of line numbers that Prism will highlight via the `data-line` attribute on `<pre>`.
- `<template>`: Required child node containing the raw code; the component dedents, trims, and HTML-encodes the content before rendering.
- Copy action: Each tab renders a toolbar button that copies the raw code to the clipboard and briefly shows success/failure feedback.

## Features

1. Accessible tab handling (keyboard support, ARIA roles, focus management).
2. Copy-to-clipboard button with tooltip feedback.
3. Auto-dedents and HTML-encodes code from a `<template>` child for safe rendering.
4. Light styling tokens (`--tabs-*`) let you override the tab chrome without touching the shadow DOM.
5. Configuration via simple attributes (`alignment`, `disabled`, `data-line-numbers`, `data-highlight`).

## Development

```
npm run dev
npm run build
npm run lint
```

## Limitations

- **Syntax highlighting is currently broken** because the Prism JavaScript runtime is not bundled or loaded automatically; the component only injects the Tomorrow theme CSS, so every snippet renders unstyled until you load `https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/prism.min.js` yourself.

## License

MIT (see [LICENSE](LICENSE)).
