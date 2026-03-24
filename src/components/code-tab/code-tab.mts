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

    const language = rawLanguage.replace("HubL", "jinja2").toLowerCase();

    // Ensure whitespace formatting is stripped properly
    const contentText = (this.textContent ?? "").replace(/^\s+/g, "");
    const code = isEscaped ? contentText : encodeHtml(contentText);
    this.#codeToCopy = contentText;

    // Using createContextualFragment instead of innerHTML
    const templateHTML = /*html*/`
      <style>
        /* fallback for Firefox and Safari not supporting import assertion */
        @import "{{ get_asset_url('../css/components/prism.css')}}";
        :host {
          display:block;
          background:rgb(26, 31, 37);
        }

        .code-snippet {
          position:relative;
          /* CHANGED: Removed padding-bottom since the pre tag dictates the height */
        }

        .code-snippet__toolbar {
          /* CHANGED: Added position: absolute so it sits exactly on the same line as the code */
          position:absolute;
          /* CHANGED: Shifted upwards to 8px for precise vertical alignment with the text */
          top:-0.25em;
          right: 8px;
          display:flex;
          align-items:center;
          justify-content:flex-end;
          z-index:2;
          /* CHANGED: Removed background and padding so it floats cleanly */
        }

        .code-snippet__copy {
          position:relative;
          appearance:none;
          border:1px solid rgb(69, 77, 88);
          background:rgb(39, 46, 54);
          color:rgb(219, 225, 231);
          border-radius:6px;
          width:38px;
          height:38px;
          display:inline-flex;
          align-items:center;
          justify-content:center;
          cursor:pointer;
        }

        .code-snippet__copy::after {
          content:attr(data-tooltip);
          position:absolute;
          bottom:calc(100% + 8px);
          right:0;
          white-space:nowrap;
          background:rgb(15, 18, 22);
          color:rgb(238, 242, 246);
          border:1px solid rgb(69, 77, 88);
          border-radius:6px;
          padding:6px 8px;
          font-size:12px;
          line-height:1;
          opacity:0;
          pointer-events:none;
          transform:translateY(2px);
          transition:opacity 140ms ease, transform 140ms ease;
        }

        .code-snippet__copy:hover::after,
        .code-snippet__copy:focus-visible::after {
          opacity:1;
          transform:translateY(0);
        }

        .code-snippet__copy svg {
          width:18px;
          height:18px;
          fill:currentColor;
        }

        .code-snippet__copy:focus-visible {
          outline:2px solid rgb(120, 184, 255);
          outline-offset:1px;
        }

        .code-snippet__copy[disabled] {
          opacity:0.6;
          cursor:not-allowed;
        }

        :host code[class*="language-"], :host pre[class*="language-"] {
          margin:0;
        }

        :host pre[class*="language-"] {
          background:rgb(26, 31, 37);
          color:rgb(224, 230, 236) !important;
          /* CHANGED: Adjusted right padding (58px) to prevent code from rolling under the absolute button, aligned top/bottom to 16px */
          padding:16px 58px 16px 20px;
          border-radius:0;
          overflow:auto;
          position:relative;
          z-index:0;
          font-family:ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
          font-size:16px;
          line-height:1.6;
        }

        /* Ensure token colors (Prism) and raw code inherit a readable color */
        :host pre[class*="language-"] *, :host code[class*="language-"] * {
          color: inherit !important;
        }

        :host code[class*="language-"] {
          color:inherit;
          text-shadow:none;
          white-space:pre;
        }
      </style>
      <div class="code-snippet">
          <div class="code-snippet__toolbar">
            <button class="code-snippet__copy" type="button" aria-label="Copy to clipboard" aria-live="polite" data-tooltip="Copy to clipboard">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M16 1H6C4.9 1 4 1.9 4 3V17H6V3H16V1ZM19 5H10C8.9 5 8 5.9 8 7V21C8 22.1 8.9 23 10 23H19C20.1 23 21 22.1 21 21V7C21 5.9 20.1 5 19 5ZM19 21H10V7H19V21Z" />
              </svg>
            </button>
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

  public disconnectedCallback(): void {
    this.#copyButton?.removeEventListener("click", this.#onCopyCode);

    if (this.#copyFeedbackTimer !== null) {
      clearTimeout(this.#copyFeedbackTimer);
    }
  }

  public attributeChangedCallback(name: string): void {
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

    this.#copyButton.setAttribute("data-tooltip", label);

    if (this.#copyFeedbackTimer !== null) {
      clearTimeout(this.#copyFeedbackTimer);
    }

    this.#copyFeedbackTimer = setTimeout(() => {
      if (!this.#copyButton) return;
      this.#copyButton.setAttribute("data-tooltip", "Copy to clipboard");
    }, 1200);
  }

  #syncDisabledState(): void {
    if (!this.#copyButton) return;

    const isDisabled = this.hasAttribute("disabled");
    this.#copyButton.disabled = isDisabled;
    this.#copyButton.setAttribute("aria-disabled", isDisabled ? "true" : "false");
  }
}
