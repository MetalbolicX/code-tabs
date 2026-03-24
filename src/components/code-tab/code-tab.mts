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
          padding-bottom:8px;
        }

        .code-snippet__toolbar {
          display:flex;
          align-items:center;
          justify-content:flex-end;
          padding:10px 16px 0;
          background:rgb(26, 31, 37);
          z-index:2;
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
          padding:20px 16px 22px;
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

  /**
   * Attempts to copy the component's code snippet to the system clipboard and updates the UI copy label.
   * @description
   * - If the internal copy button element (`#copyButton`) is not present or the host element has a `disabled`
   *   attribute, the method returns early without performing any clipboard operations.
   * - Uses the Clipboard API (`navigator.clipboard.writeText`) to write `#codeToCopy`.
   * - On success, updates the button label via `#setCopyLabel("Copied")`.
   * - On failure, catches the error and updates the button label via `#setCopyLabel("Copy failed")`.
   *
   * This method handles errors internally and does not throw. Clipboard access may be denied by the browser
   * or require a user gesture/permission.
   *
   * @private
   * @async
   * @returns {Promise<void>} Resolves when the copy attempt (and subsequent label update) completes.
   */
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

  /**
   * Sets the copy button's text to the provided label and restores it to "Copy" after 1200ms.
   * @description
   * No-op if the internal #copyButton is not available. Any existing feedback timer is cleared
   * before scheduling a new one so the revert delay is restarted on each invocation. The method
   * updates the button's textContent immediately and schedules a timeout that will reset it to "Copy".
   *
   * @param label - The temporary label to display on the copy button (e.g., "Copied!", "Failed")
   * @private
   */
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

  /**
   * Synchronizes the disabled state of the component's internal copy button with the host element.
   * @description
   * Reads the host element's "disabled" attribute and applies it to the copy button's
   * `disabled` property and `aria-disabled` attribute. Returns early if the copy button is not present.
   *
   * @private
   * @returns void
   */
  #syncDisabledState(): void {
    if (!this.#copyButton) return;

    const isDisabled = this.hasAttribute("disabled");
    this.#copyButton.disabled = isDisabled;
    this.#copyButton.setAttribute("aria-disabled", isDisabled ? "true" : "false");
  }
}
