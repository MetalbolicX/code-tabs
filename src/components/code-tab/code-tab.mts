import { encodeHtml } from "@/utils/index.mjs";

// Ensure Prism is available in your global scope or imported here.
declare const Prism: { highlightAllUnder: (element: ShadowRoot | HTMLElement) => void };

/**
 * <code-tab> element for displaying individual language blocks.
 */
export class CodeTab extends HTMLElement {
  static observedAttributes = ["disabled"];

  #copyButton: HTMLButtonElement | null = null;

  #codeToCopy = "";

  #copyFeedbackTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  connectedCallback(): void {
    const rawLanguage = this.getAttribute("data-language") ?? "";
    const lineNumbers = this.getAttribute("data-line-numbers") === "false" ? "no-line-numbers" : "line-numbers";
    const isEscaped = this.getAttribute("data-escaped") === "true";
    const linesToHighlight = this.getAttribute("data-highlight") ?? "";
    const languageLabel = rawLanguage || "text";

    const language = rawLanguage.replace("HubL", "jinja2").toLowerCase();

    const contentText = (this.textContent ?? "").replace(/^\s+/g, "");
    const code = isEscaped ? contentText : encodeHtml(contentText);
    this.#codeToCopy = contentText;

    // Using createContextualFragment instead of innerHTML
    const templateHTML = `
      <style>
        /* fallback for Firefox and Safari not supporting import assertion */
        @import "{{ get_asset_url('../css/components/prism.css')}}";
        :host { display:block; }
        .code-snippet__toolbar {
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:12px;
          background:rgb(38, 38, 38);
          color:rgb(206, 206, 206);
          padding:8px 12px;
          font-size:12px;
          line-height:1;
          border-top-left-radius:6px;
          border-top-right-radius:6px;
        }
        .code-snippet__language {
          font-weight:600;
          letter-spacing:0.2px;
        }
        .code-snippet__copy {
          appearance:none;
          border:1px solid rgb(89, 89, 89);
          background:rgb(56, 56, 56);
          color:rgb(255, 255, 255);
          font-size:12px;
          border-radius:4px;
          padding:6px 8px;
          cursor:pointer;
        }
        .code-snippet__copy:focus-visible {
          outline:2px solid rgb(120, 184, 255);
          outline-offset:1px;
        }
        .code-snippet__copy[disabled] {
          opacity:0.6;
          cursor:not-allowed;
        }
        :host code[class*="language-"], :host pre[class*="language-"] { margin-top:0; }
        :host pre[class*="language-"] {
          border-top-left-radius:0;
          border-top-right-radius:0;
        }
      </style>
      <div class="code-snippet">
          <div class="code-snippet__toolbar">
            <span class="code-snippet__language">${languageLabel}</span>
            <button class="code-snippet__copy" type="button" aria-live="polite">Copy</button>
          </div>
          <pre class="${lineNumbers}" data-line="${linesToHighlight}"><code class="language-${language}">${code}</code></pre>
      </div>
    `;

    this.shadowRoot?.replaceChildren();
    const fragment = document.createRange().createContextualFragment(templateHTML);
    this.shadowRoot?.appendChild(fragment);
    this.#copyButton = this.shadowRoot?.querySelector(".code-snippet__copy") ?? null;
    this.#copyButton?.addEventListener("click", this.#onCopyCode);
    this.#syncDisabledState();

    // Tell Prism to syntax highlight the code block
    if (typeof Prism !== "undefined") {
      Prism.highlightAllUnder(this.shadowRoot!);
    }
  }

  disconnectedCallback(): void {
    this.#copyButton?.removeEventListener("click", this.#onCopyCode);
    if (this.#copyFeedbackTimer !== null) {
      clearTimeout(this.#copyFeedbackTimer);
    }
  }

  attributeChangedCallback(name: string): void {
    if (name === "disabled") {
      this.#syncDisabledState();
    }
  }

  #onCopyCode = async (): Promise<void> => {
    if (!this.#copyButton) return;
    if (this.hasAttribute("disabled")) return;

    try {
      await navigator.clipboard.writeText(this.#codeToCopy);
      this.#setCopyLabel("Copied");
    } catch {
      this.#setCopyLabel("Copy failed");
    }
  };

  #setCopyLabel(label: string): void {
    if (!this.#copyButton) return;

    this.#copyButton.textContent = label;

    if (this.#copyFeedbackTimer !== null) {
      clearTimeout(this.#copyFeedbackTimer);
    }

    this.#copyFeedbackTimer = setTimeout(() => {
      if (!this.#copyButton) return;
      this.#copyButton.textContent = "Copy";
    }, 1200);
  }

  #syncDisabledState(): void {
    if (!this.#copyButton) return;

    const isDisabled = this.hasAttribute("disabled");
    this.#copyButton.disabled = isDisabled;
    this.#copyButton.setAttribute("aria-disabled", isDisabled ? "true" : "false");
  }
}
