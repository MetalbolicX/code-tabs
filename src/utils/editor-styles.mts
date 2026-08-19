/**
 * Per-document style install state — keyed by Document, value is the
 * installed CSSStyleSheet (preferred) or HTMLStyleElement (fallback).
 * WeakMap guarantees GC-safety when iframe documents are discarded.
 */
const installedStyles = new WeakMap<Document, CSSStyleSheet | HTMLStyleElement>();

const EDITOR_STYLE_SELECTOR = "[data-mce-embed-content~=\"<code-block\"]";
const EDITOR_STYLE_CSS = `
  .hs-inline-edit .hs-embed-wrapper${EDITOR_STYLE_SELECTOR} .hs-embed-content-wrapper {
      display: block;
      background: rgb(45, 45, 45);
      min-height: 20px;
      padding: 10px;
      line-height:1;
      color: rgb(204, 204, 204);
  }
  .hs-inline-edit .hs-embed-wrapper${EDITOR_STYLE_SELECTOR} .hs-embed-content-wrapper:before {
      content:"Please make sure to escape HTML and HubL before using in blog posts.";
      display:block;
      position:relative;
      color:red;
      font-weight: bold;
  }
  .hs-inline-edit .hs-embed-wrapper${EDITOR_STYLE_SELECTOR}:hover .hs-embed-content-wrapper:after {
      content:"Use the post preview to see an accurate depiction of how the code block will display.";
      display:block;
      font-size:.9em;
      position:relative;
      color:gray;
      font-style:italic;
  }
`;

/**
 * Injects content editor-only styles when the component is viewed in the page editor.
 * When called with no argument (or with an explicit `document`), styles are installed
 * on that document's `adoptedStyleSheets` if available, otherwise degraded to a
 * `<style>` element in the document head.
 *
 * Idempotent per document — subsequent calls for the same document are no-ops.
 *
 * @param target - Optional target Document to install styles into.
 *                  Defaults to the global `document` when omitted.
 */
export /**
        *
        */
const injectEditorStyles = (target?: Document): void => {
  /**
   *
   */
  const doc = target ?? document;

  // Gate: only install when the editor flag is set on the window
  // (target ?? document).defaultView === window in the primary doc
  // @ts-expect-error - hsInEditor might be defined globally by HubSpot
  if (!doc.defaultView?.hsInEditor) {
    return;
  }

  // Idempotency probe — O(1) no-op for already-installed documents
  if (installedStyles.has(doc)) {
    return;
  }

  /**
   *
   */
  let styleHandle: CSSStyleSheet | HTMLStyleElement;

  try {
    // Attempt realm-native CSSStyleSheet + adoptedStyleSheets (same-origin)
    const styleSheet = new CSSStyleSheet();
    styleSheet.replaceSync(EDITOR_STYLE_CSS);
    doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, styleSheet];
    styleHandle = styleSheet;
  } catch {
    // Degrade to a document-owned <style> element when adoptedStyleSheets
    // is unavailable or throws (e.g., cross-origin sandbox, custom document)
    const styleEl = doc.createElement("style");
    styleEl.setAttribute("data-code-tabs-editor-style", "");
    styleEl.textContent = EDITOR_STYLE_CSS;
    doc.head.appendChild(styleEl);
    styleHandle = styleEl;
  }

  installedStyles.set(doc, styleHandle);
};
