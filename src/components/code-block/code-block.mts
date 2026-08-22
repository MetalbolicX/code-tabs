/**
 * <code-block> custom element - The container where <code-tab> elements reside.
 */
import {
  attachShadowRoot,
  renderShadowTemplate,
  syncDisabledFlag,
} from "@/components/shared/shadow-template.mjs";
import { injectEditorStyles } from "@/utils/editor-styles.mjs";

/**
 *
 */
export class CodeBlock extends HTMLElement {
  public static observedAttributes = ["disabled", "alignment"];

  #activeTabIndex = 0;
  #codeTabs: HTMLElement[] = [];
  #tabButtons: HTMLButtonElement[] = [];
  #tabList: HTMLDivElement | null = null;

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
    if (name === "alignment") {
      this.#renderTabState();
      return;
    }

    if (name === "disabled") {
      this.#syncDisabledState();
      return;
    }
  }

  /**
   *
   */
  public connectedCallback(): void {
    if (!this.shadowRoot) return;

    this.#renderTemplate();
    this.#collectCodeTabs();
    this.#createTabButtons();
    this.#bindEvents();
    this.#renderTabState();

    injectEditorStyles(this.ownerDocument);
  }

  /**
   *
   */
  public disconnectedCallback(): void {
    this.#tabList?.removeEventListener("keydown", this.#onTabListKeyDown);

    for (/**
          *
          */
    const tabButton of this.#tabButtons) {
      tabButton.removeEventListener("click", this.#onTabButtonClick);
    }
  }

  /**
   * Selects the tab at the specified index and updates the rendered tab state.
   * @description
   * This method validates the provided index and performs no action if:
   * - the index is not an integer,
   * - the host element has the "disabled" attribute,
   * - the index is out of range (less than 0 or greater than or equal to the number of tabs).
   *
   * When the index is valid, the component's active tab index is updated and the tab UI is re-rendered.
   *
   * @param index - The zero-based index of the tab to activate. Must be an integer in the range [0, this.#codeTabs.length).
   * @returns void
   */
  public selectTab(index: number): void {
    if (!Number.isInteger(index)) return;
    if (this.hasAttribute("disabled")) return;
    if (index < 0 || index >= this.#codeTabs.length) return;

    this.#activeTabIndex = index;
    this.#renderTabState();
  }

  /**
   * Binds event listeners to tab-related elements.
   * Attaches keydown listener to the tablist and click listeners to tab buttons.
   * Also synchronizes the disabled state across all tab controls.
   *
   * @private
   * @returns void
   */
  #bindEvents(): void {
    if (!this.#tabList) return;

    this.#tabList.addEventListener("keydown", this.#onTabListKeyDown as (event: Event) => void);

    for (/**
          *
          */
    const tabButton of this.#tabButtons) {
      tabButton.addEventListener("click", this.#onTabButtonClick);
    }

    this.#syncDisabledState();
  }

  /**
   * Collects references to slotted code-tab children and the tablist container.
   * Queries the shadow DOM for the tablist element and stores references to
   * code-tab children and initializes the tab buttons array.
   *
   * @private
   * @returns void
   */
  #collectCodeTabs(): void {
    if (!this.shadowRoot) return;

    /**
     *
     */
    const tabList = this.shadowRoot.querySelector<HTMLDivElement>(
      ".code-block__tablist",
    );
    this.#codeTabs = Array.from(this.querySelectorAll("code-tab"));
    this.#tabButtons = [];
    this.#tabList = tabList;
  }

  /**
   * Creates and appends tab buttons for each code-tab child element.
   * Sets up accessibility attributes on both the buttons and their associated
   * code-tab panels. Skips processing if no tabList reference is available.
   *
   * @private
   * @returns void
   */
  #createTabButtons(): void {
    if (!this.#tabList) return;

    for (/**
          *
          */
    const [i, individualCodeTab] of this.#codeTabs.entries()) {
      /**
       *
       */
      const buttonLabel = individualCodeTab.getAttribute("data-label") ?? "";

      individualCodeTab.setAttribute("aria-labelledby", `tab-${i}`);
      individualCodeTab.setAttribute("id", `tabPanel-${i}`);
      individualCodeTab.setAttribute("role", "tabpanel");

      /**
       *
       */
      const tabButton = this.ownerDocument.createElement("button");
      tabButton.setAttribute("role", "tab");
      tabButton.id = `tab-${i}`;
      tabButton.setAttribute("aria-controls", `tabPanel-${i}`);
      tabButton.setAttribute("data-index", `${i}`);
      tabButton.textContent = buttonLabel;

      this.#tabList.appendChild(tabButton);
      this.#tabButtons = [...this.#tabButtons, tabButton];
    }

    this.#activeTabIndex = 0;
  }

  /**
   * Handles click events on tab buttons.
   * @description
   * Retrieves the clicked button's "data-index" attribute, parses it as a base-10 integer,
   * and delegates to `#selectTabAndFocus` to activate and focus the tab with that index.
   * If the "data-index" attribute is not present the handler is a no-op.
   *
   * @param event - The click event dispatched by the tab button.
   * @private
   * @returns void
   */
  #onTabButtonClick = (event: Event): void => {
    /**
     *
     */
    const currentTarget = event.currentTarget as HTMLButtonElement | null;
    /**
     *
     */
    const rawIndex = currentTarget?.getAttribute("data-index");
    if (!rawIndex) return;

    /**
     *
     */
    const index = Number.parseInt(rawIndex, 10);
    this.#selectTabAndFocus(index);
  };

  /**
   * Handle keyboard interactions for the tab list.
   * @description
   * Behaviour:
   * - No-op if the host element has the "disabled" attribute or there are no tab buttons.
   * - Responds to: ArrowRight, ArrowLeft, Home, End, Enter, and Space.
   * - ArrowRight: move to the next tab (wraps to the first).
   * - ArrowLeft: move to the previous tab (wraps to the last).
   * - Home: select and focus the first tab.
   * - End: select and focus the last tab.
   * - Enter or Space: activate/select the currently focused tab.
   * - Prevents the default action for handled keys and delegates selection/focus to #selectTabAndFocus(index).
   *
   * @private
   * @param event - The keyboard event from the tab list.
   * @returns void
   */
  #onTabListKeyDown = (event: KeyboardEvent): void => {
    if (this.hasAttribute("disabled")) return;
    if (this.#tabButtons.length === 0) return;

    /**
     *
     */
    const key = event.key;
    /**
     *
     */
    const totalTabs = this.#tabButtons.length;
    /**
     *
     */
    const shouldHandle = [
      " ",
      "ArrowLeft",
      "ArrowRight",
      "End",
      "Enter",
      "Home",
    ].includes(key);
    if (!shouldHandle) return;

    event.preventDefault();

    if (key === "ArrowRight") {
      /**
       *
       */
      const nextIndex = (this.#activeTabIndex + 1) % totalTabs;
      this.#selectTabAndFocus(nextIndex);
      return;
    }

    if (key === "ArrowLeft") {
      /**
       *
       */
      const previousIndex = (this.#activeTabIndex - 1 + totalTabs) % totalTabs;
      this.#selectTabAndFocus(previousIndex);
      return;
    }

    if (key === "Home") {
      this.#selectTabAndFocus(0);
      return;
    }

    if (key === "End") {
      this.#selectTabAndFocus(totalTabs - 1);
      return;
    }

    if (key === "Enter" || key === " ") {
      this.#selectTabAndFocus(this.#activeTabIndex);
    }
  };

  /**
   * Updates the visual and accessibility state of the tab buttons and their associated code panels
   * to reflect the currently active tab index.
   * @description
   * Behavior:
   * - No-op if there are no tab buttons.
   * - For each tab button, sets:
   *   - aria-selected to "true" for the active button and "false" for others.
   *   - tabindex to "0" for the active button and "-1" for others.
   * - For each code panel, toggles visibility:
   *   - hidden attribute true and display: none for inactive panels.
   *   - hidden attribute false and display: block for the active panel.
   *
   * Side effects:
   * - Mutates DOM attributes and inline styles on elements referenced by `#tabButtons` and `#codeTabs`.
   * - May trigger layout/reflow due to style changes.
   *
   * Dependencies:
   * - Relies on `#tabButtons`, `#codeTabs`, and `#activeTabIndex` being kept in sync.
   *
   * Complexity: O(n) where n is the greater of the number of tab buttons and code panels.
   *
   * @private
   * @returns void
   */
  #renderTabState(): void {
    if (this.#tabButtons.length === 0) return;

    for (/**
          *
          */
    const [i, tabButton] of this.#tabButtons.entries()) {
      /**
       *
       */
      const isSelected = i === this.#activeTabIndex;
      tabButton.setAttribute("aria-selected", isSelected ? "true" : "false");
      tabButton.setAttribute("tabindex", isSelected ? "0" : "-1");
    }

    for (/**
          *
          */
    const [i, codeTab] of this.#codeTabs.entries()) {
      /**
       *
       */
      const isSelected = i === this.#activeTabIndex;
      codeTab.hidden = !isSelected;
      codeTab.style.display = isSelected ? "block" : "none";
    }
  }

  /**
   * Builds and injects the component's shadow DOM template.
   * Creates the tablist structure, styles, and slot for code-tab children.
   *
   * @private
   * @returns void
   */
  #renderTemplate(): void {
    if (!this.shadowRoot) return;

    /**
     *
     */
    const templateHTML = /*html*/ `
      <style>
        :host{
          --tabs-border-color: rgb(81, 111, 132);
          --tabs-bg-color: rgb(38, 52, 64);
          --tabs-bg-active: rgb(38, 52, 64);
          --tabs-label-active: rgb(230, 234, 238);
          --tabs-label-inactive: rgb(108, 136, 153);
          --tabs-accent: rgb(72, 199, 142);
          display:block;
          border:1px solid var(--tabs-border-color);
          border-radius:4px;
          background:var(--tabs-bg-color);
          overflow:hidden;
        }

        .code-block{
          display:block;
          background:var(--tabs-bg-color);
        }

        .code-block__tablist{
          display:flex;
          align-items:center;
          justify-content:flex-start;
          overflow:auto;
          border-bottom:1px solid var(--tabs-border-color);
        }

        :host([alignment="center"]) .code-block__tablist{
          justify-content:center;
        }

        :host([alignment="right"]) .code-block__tablist{
          justify-content:flex-end;
        }

        .code-block__tablist button{
          appearance:none;
          border:0;
          border-right:1px solid var(--tabs-border-color);
          border-top:2px solid transparent;
          background:transparent;
          padding:10px 16px;
          color:var(--tabs-label-inactive);
          font-family: inherit;
          font-size:14px;
          line-height:1.5;
          cursor:pointer;
          transition:color 120ms ease;
        }

        .code-block__tablist button:last-of-type{
          border-right:0;
        }

        .code-block__tablist button[disabled]{
          opacity:0.5;
          cursor:not-allowed;
        }

        .code-block__tablist button[aria-selected="true"]{
          border-top-color:var(--tabs-accent);
          color:var(--tabs-label-active);
          background:var(--tabs-bg-active);
        }

        .code-block__tablist button:hover:not([disabled]){
          color:var(--tabs-label-active);
        }

        slot {
          display:block;
        }

        ::slotted(code-tab){
          display:block;
        }

        ::slotted(code-tab[hidden]){
          display:none !important;
        }
      </style>
      <section class="code-block">
        <div class="code-block__tablist" role="tablist" aria-label="Code Example" aria-orientation="horizontal"></div>
        <slot></slot>
      </section>
    `;

    renderShadowTemplate(this.shadowRoot, templateHTML);
  }

  /**
   * Selects the tab at the given index and moves focus to its associated tab button.
   * @description
   * Delegates selection to `selectTab(index)` and attempts to focus the corresponding
   * element from the internal `#tabButtons` collection. If no button exists at the
   * provided index, the focus step is skipped.
   *
   * @param index - Zero-based index of the tab to select and focus.
   * @returns void
   * @private
   */
  #selectTabAndFocus(index: number): void {
    this.selectTab(index);
    this.#tabButtons.at(index)?.focus();
  }

  /**
   * Synchronizes the host element's "disabled" state with child tab controls.
   * @description
   * Reads whether the host has a "disabled" attribute and applies that boolean to:
   * - this.#tabButtons: sets the .disabled property and updates the "aria-disabled" attribute.
   * - this.#codeTabs: toggles the "disabled" attribute and updates the "aria-disabled" attribute.
   *
   * This method mutates DOM properties/attributes and has no return value.
   *
   * @private
   * @returns void
   */
  #syncDisabledState(): void {
    /**
     *
     */
    const isDisabled = this.hasAttribute("disabled");

    for (/**
          *
          */
    const tabButton of this.#tabButtons) {
      syncDisabledFlag(tabButton, isDisabled);
    }

    for (/**
          *
          */
    const codeTab of this.#codeTabs) {
      codeTab.toggleAttribute("disabled", isDisabled);
      codeTab.setAttribute("aria-disabled", isDisabled ? "true" : "false");
    }
  }
}
