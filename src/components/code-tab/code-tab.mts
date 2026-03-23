import { encodeHtml } from "@/utils/index.mjs";

// Ensure Prism is available in your global scope or imported here.
declare const Prism: { highlightAllUnder: (element: ShadowRoot | HTMLElement) => void };

/**
 * <code-tab> element for displaying individual language blocks.
 */
export class CodeTab extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  connectedCallback(): void {
    const rawLanguage = this.getAttribute("data-language") ?? "";
    const lineNumbers = this.getAttribute("data-line-numbers") === "false" ? "no-line-numbers" : "line-numbers";
    const isEscaped = this.getAttribute("data-escaped") === "true";
    const linesToHighlight = this.getAttribute("data-highlight") ?? "";

    const language = rawLanguage.replace("HubL", "jinja2").toLowerCase();

    const contentText = this.innerHTML.replace(/^\s+/g, "");
    const code = isEscaped ? contentText : encodeHtml(contentText);

    // Using createContextualFragment instead of innerHTML
    const templateHTML = `
      <style>
        /* fallback for Firefox and Safari not supporting import assertion */
        @import "{{ get_asset_url('../css/components/prism.css')}}";
        :host { display:block; }
        :host code[class*="language-"], :host pre[class*="language-"] { margin-top:0; }
      </style>
      <div class="code-snippet">
          <pre class="${lineNumbers}" data-line="${linesToHighlight}"><code class="language-${language}">${code}</code></pre>
      </div>
    `;

    const fragment = document.createRange().createContextualFragment(templateHTML);
    this.shadowRoot?.appendChild(fragment);

    // Tell Prism to syntax highlight the code block
    if (typeof Prism !== "undefined") {
      Prism.highlightAllUnder(this.shadowRoot!);
    }
  }
}
