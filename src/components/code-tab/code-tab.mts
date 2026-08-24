/**
 *
 */
const COPY_FEEDBACK_DURATION_MS = 1200;

import {
  attachShadowRoot,
  renderShadowTemplate,
  syncDisabledFlag,
} from "@/components/shared/shadow-template.mjs";
import { onGrammarRegistered } from "@/highlighting/grammar-events.mjs";
import { getHighlighter } from "@/highlighting/registry.mjs";
import { injectEditorStyles } from "@/utils/editor-styles.mjs";
import {
  encodeHtml,
  extractCodeContent,
} from "@/utils/index.mjs";

/**
 * <code-tab> element for displaying individual language blocks.
 *
 * @fires highlight-error - Dispatched when the Prism grammar for the language is not
 *   available. The event is a `CustomEvent` with `composed: true` and
 *   `detail: { language: string }`.
 *
 * @attribute highlight-state - Reflects grammar loading state: `"pending"` while
 *   `#applyHighlighting` is running, then `"loaded"` if the grammar loaded
 *   successfully or `"unsupported"` if no Prism component exists for the language.
 */
export class CodeTab extends HTMLElement {
  public static observedAttributes = ["disabled"];

  #codeToCopy = "";
  #copyButton: HTMLButtonElement | null = null;
  #copyFeedbackTimer: null | ReturnType<typeof setTimeout> = null;
  #grammarRetryCount = 0;
  #grammarRetryLimit = 3;
  #grammarWatchTeardown: (() => void) | undefined;

  /**
   *
   */
  constructor() {
    super();
    attachShadowRoot(this);
  }

  public adoptedCallback(): void {
    injectEditorStyles(this.ownerDocument);
  }

  /**
   *
   */
  public attributeChangedCallback(name: string): void {
    if (name === "disabled") {
      this.#syncDisabledState();
    }
  }

  /**
   *
   */
  public connectedCallback(): void {
    this.#renderTemplate();
    this.#cacheDomReferences();
    this.#bindEvents();
    void this.#applyHighlighting();

    injectEditorStyles(this.ownerDocument);
  }

  /**
   *
   */
  public disconnectedCallback(): void {
    this.#teardownGrammarWatch();
    this.#copyButton?.removeEventListener("click", () => {
      void this.#onCopyCode();
    });
    if (this.#copyFeedbackTimer !== null) {
      clearTimeout(this.#copyFeedbackTimer);
    }
  }

  /**
   * Loads the Prism grammar requested via `data-language` and applies syntax highlighting.
   * Falls back to plain text (`language-none`) when Prism has no component for the language.
   */
  async #applyHighlighting(): Promise<void> {
    /**
     *
     */
    const shadowRoot = this.shadowRoot;
    if (!shadowRoot) return;

    /**
     *
     */
    const codeElement = shadowRoot.querySelector<HTMLElement>("code[data-prism-language]");
    if (!codeElement) return;

    this.setAttribute("highlight-state", "pending");

    /**
     *
     */
    const prismLanguage = codeElement.getAttribute("data-prism-language") ?? "none";
    /**
     *
     */
    const highlighter = getHighlighter();
    /**
     *
     */
    const outcome = await highlighter.highlight({
      codeElement,
      language: prismLanguage,
      root: shadowRoot,
    });
    if (!this.isConnected) return;
    if (outcome === "highlighted") {
      this.#teardownGrammarWatch();
      this.setAttribute("data-prism-supported", "true");
      this.setAttribute("highlight-state", "loaded");
    } else {
      this.setAttribute("data-prism-supported", "false");
      this.setAttribute("highlight-state", "unsupported");
      /**
       * Detail includes reason and attempts when the adapter applied bounded
       * retry (WU3) and the grammar was unavailable after exhausting retries.
       */
      const detail: { attempts?: number; language: string; reason?: string } = {
        language: prismLanguage,
      };
      // outcome is not "highlighted" here — narrow to "unsupported" or the
      // unavailable object by checking the status property directly.
      if ((outcome as { status?: string }).status === "unavailable") {
        /**
         * Narrowed to the WU3 unavailable outcome carrying retry detail.
         */
        const unavailable = outcome as { attempts: number; reason: string; status: "unavailable" };
        detail.attempts = unavailable.attempts;
        detail.reason = unavailable.reason;
      }
      this.dispatchEvent(
        new CustomEvent("highlight-error", {
          bubbles: false,
          composed: true,
          detail,
        }),
      );
      this.#watchForGrammarRegistration();
    }
  }

  /**
   * Binds event listeners to cached DOM elements.
   * Attaches a click listener to the copy button that triggers the copy handler.
   *
   * @private
   * @returns void
   */
  #bindEvents(): void {
    this.#copyButton?.addEventListener("click", () => {
      void this.#onCopyCode();
    });
    this.#syncDisabledState();
    this.#bindThemeErrorHandler();
  }

  /**
   * Attaches a one-time error handler to the Prism theme link element.
   * If the CDN link fails to load, injects a minimal inline fallback style.
   *
   * @private
   * @returns void
   */
  #bindThemeErrorHandler(): void {
    const shadowRoot = this.shadowRoot;
    if (!shadowRoot) return;
    const linkEl = shadowRoot.querySelector<HTMLLinkElement>("link[href]");
    if (!linkEl) return;

    let fallbackInjected = false;
    linkEl.addEventListener(
      "error",
      () => {
        if (fallbackInjected) return;
        fallbackInjected = true;
        const fallbackStyle = getHighlighter().createFallbackStyle(this.ownerDocument);
        if (!fallbackStyle) return;
        shadowRoot.appendChild(fallbackStyle);
      },
      { once: true },
    );
  }

  /**
   * Caches references to frequently accessed DOM elements.
   * Queries the shadow DOM for the copy button and assigns it to the private field.
   *
   * @private
   * @returns void
   */
  #cacheDomReferences(): void {
    this.#copyButton =
      this.shadowRoot?.querySelector(".code-snippet__copy") ?? null;
  }

  /**
   * Attempts to copy the component's code to the system clipboard and updates the copy button label.
   * @description
   * No-op if the internal copy button reference is missing or the host element has the "disabled" attribute.
   * Uses the Clipboard API (navigator.clipboard.writeText). On success the copy label is set to "Copied";
   * on failure the label is set to "Copy failed". Errors from the Clipboard API are caught and handled internally.
   *
   * @private
   * @returns Promise<void> Resolves when the copy attempt and label update have completed.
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
   * Builds the component's shadow DOM template and injects it into the shadow root.
   * Parses all relevant attributes, constructs the HTML template with Prism theme link,
   * and appends the resulting fragment to the shadow root.
   *
   * @private
   * @returns void
   */
  #renderTemplate(): void {
    /**
     *
     */
    const rawLanguage = this.getAttribute("data-language") ?? "";
    /**
     *
     */
    const lineNumbers =
      this.getAttribute("data-line-numbers") === "false"
        ? "no-line-numbers"
        : "line-numbers";
    /**
     *
     */
    const linesToHighlight = this.getAttribute("data-highlight") ?? "";

    /**
     *
     */
    const language = rawLanguage.replace("HubL", "jinja2").toLowerCase();

    // Code must be wrapped in a <template> child — see extractCodeContent.
    /**
     *
     */
    const rawCode = extractCodeContent(this);
    /**
     *
     */
    const code = encodeHtml(rawCode);
    this.#codeToCopy = rawCode;

    /**
     *
     */
    const highlighter = getHighlighter();
    /**
     *
     */
    const themeLink = highlighter.themeUrl
      ? `<link rel="stylesheet" href="${highlighter.themeUrl}" />`
      : "";
    /**
     *
     */
    const templateHTML = /*html*/ `
      ${themeLink}
      <style>
        :host {
          display:block;
          background:rgb(26, 31, 37);
        }

        .code-snippet {
          position:relative;
        }

        .code-snippet__toolbar {
          position:absolute;
          top:-0.75em;
          right:10px;
          display:flex;
          align-items:center;
          justify-content:flex-end;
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
          transition:color 200ms ease, background 200ms ease, transform 200ms ease;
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

        .code-snippet__copy:hover:not([disabled]),
        .code-snippet__copy:focus-visible:not([disabled]) {
          background:rgb(54, 62, 74);
          transform:translateY(-1px);
        }

        .code-snippet__copy:focus-visible {
          outline:2px solid rgb(120, 184, 255);
          outline-offset:2px;
        }

        .code-snippet__copy:active:not([disabled]) {
          transform:translateY(0);
        }

        .code-snippet__copy[disabled] {
          opacity:0.6;
          cursor:not-allowed;
        }

        @media (prefers-reduced-motion: reduce) {
          .code-snippet__copy:hover:not([disabled]),
          .code-snippet__copy:focus-visible:not([disabled]) {
            transform:none;
          }
        }

        :host code[class*="language-"], :host pre[class*="language-"] {
          margin:0;
        }

        :host pre[class*="language-"] {
          background:rgb(26, 31, 37);
          color:rgb(224, 230, 236) !important;
          padding:16px 58px 16px 20px;
          border-radius:0;
          overflow:auto;
          position:relative;
          z-index:0;
          font-family:ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
          font-size:16px;
          line-height:1.6;
        }

        /*:host pre[class*="language-"] *, :host code[class*="language-"] * {
          color: inherit !important;
        }*/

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
        <pre class="${lineNumbers}" data-line="${linesToHighlight}"><code class="language-none" data-prism-language="${language}">${code}</code></pre>
      </div>
    `;
    if (!this.shadowRoot) return;
    renderShadowTemplate(this.shadowRoot, templateHTML);
  }

  /**
   * Update the copy button's tooltip to the provided label and schedule it to revert to the default.
   * @description
   * If the copy button element is not available, the method returns early. Any existing feedback
   * timer is cleared before scheduling a new one to prevent multiple timers. After 1200ms the tooltip
   * is reset to "Copy to clipboard".
   *
   * @param label - The temporary tooltip text to display on the copy button.
   * @returns void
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
    }, COPY_FEEDBACK_DURATION_MS);
  }

  /**
   * Synchronizes the host element's disabled state with the internal copy button.
   * @description
   * If the copy button is not present, the method returns early. Otherwise it:
   * - Sets the button's `disabled` property to match the presence of the host's `disabled` attribute.
   * - Updates the button's `aria-disabled` attribute to "true" or "false" accordingly.
   *
   * @private
   * @returns void
   */
  #syncDisabledState(): void {
    if (!this.#copyButton) return;
    /**
     *
     */
    const isDisabled = this.hasAttribute("disabled");
    syncDisabledFlag(this.#copyButton, isDisabled);
  }

  /**
   *
   */
  #teardownGrammarWatch(): void {
    this.#grammarWatchTeardown?.();
    this.#grammarWatchTeardown = undefined;
  }

  /**
   * Subscribes (once) to grammar-registration events so an unsupported tab
   * can re-run #applyHighlighting when a loader for its language is
   * registered at runtime (Recipe 2 / registerLanguage).
   */
  #watchForGrammarRegistration(): void {
    if (!this.isConnected) return;
    if (this.#grammarWatchTeardown) return;
    this.#grammarWatchTeardown = onGrammarRegistered(() => {
      if (!this.isConnected || this.#grammarRetryCount >= this.#grammarRetryLimit) {
        this.#teardownGrammarWatch();
        return;
      }
      this.#grammarRetryCount += 1;
      void this.#applyHighlighting();
    });
  }
}
