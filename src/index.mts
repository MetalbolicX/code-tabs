import { CodeBlock } from "./components/code-block/index.mjs";
import { CodeTab } from "./components/code-tab/index.mjs";
import { injectEditorStyles } from "./utils/index.mjs";
import { registerLanguage, setHighlighter, getHighlighter } from "./highlighting/public-api.mjs";

// Global initialization logic
injectEditorStyles();

// Register the custom elements to the window
if (typeof window !== "undefined") {
  window.customElements.define("code-tab", CodeTab);
  window.customElements.define("code-block", CodeBlock);
  window.codeTabs = { registerLanguage, setHighlighter };
}

// Export for library usage
export { CodeBlock, CodeTab, registerLanguage, setHighlighter, getHighlighter };
