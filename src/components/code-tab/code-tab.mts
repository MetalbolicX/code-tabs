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
    const templateHTML = /*html*/`
      <style>
        /* fallback for Firefox and Safari not supporting import assertion */
        @import "{{ get_asset_url('../css/components/prism.css')}}";
        :host {
          display:block;
        }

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

        :host code[class*="language-"], :host pre[class*="language-"] {
          margin-top:0;
        }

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

    this.#copyButton.textContent = label;

    if (this.#copyFeedbackTimer !== null) {
      clearTimeout(this.#copyFeedbackTimer);
    }

    this.#copyFeedbackTimer = setTimeout(() => {
      if (!this.#copyButton) return;
      this.#copyButton.textContent = "Copy";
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
