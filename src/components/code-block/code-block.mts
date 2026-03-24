/**
 * <code-block> custom element - The container where <code-tab> elements reside.
 */
export class CodeBlock extends HTMLElement {
  static observedAttributes = ["disabled", "aligment", "alignment"];

  #activeTabIndex = 0;

  #codeTabs: HTMLElement[] = [];

  #tabButtons: HTMLButtonElement[] = [];

  #tabList: HTMLDivElement | null = null;

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  connectedCallback(): void {
    if (!this.shadowRoot) return;

    const templateHTML = `
      <style>
        :host{
          --activeColor: rgb(153, 153, 153);
          --inactiveColor: rgb(45, 45, 45);
        }
        .code-block{
          display:block;
        }
        .code-block__tablist{
          display:flex;
          align-items:center;
          justify-content:flex-start;
          overflow:auto;
        }
        :host([aligment="center"]) .code-block__tablist{
          justify-content:center;
        }
        :host([aligment="right"]) .code-block__tablist{
          justify-content:flex-end;
        }
        .code-block__tablist button{
          appearance:none;
          border-width:0;
          background:var(--activeColor);
          padding:15px;
          color:#fff;
          border-right:1px solid var(--activeColor);
          cursor:pointer;
        }
        .code-block__tablist button:last-of-type{
          border-right:0;
        }
        .code-block__tablist button[disabled]{
          opacity:0.5;
          cursor:not-allowed;
        }
        .code-block__tablist button[aria-selected="true"]{
          background:var(--inactiveColor);
        }
      </style>
        <section class="code-block">
          <div class="code-block__tablist" role="tablist" aria-label="Code Example" aria-orientation="horizontal"></div>
          <slot></slot>
      </section>
    `;

    this.shadowRoot.textContent = "";
    const fragment = document.createRange().createContextualFragment(templateHTML);
    this.shadowRoot.appendChild(fragment);

    const tabList = this.shadowRoot.querySelector(".code-block__tablist") as HTMLDivElement | null;
    this.#codeTabs = Array.from(this.querySelectorAll("code-tab"));
    this.#tabButtons = [];
    this.#tabList = tabList;

    if (!tabList) return;
    tabList.addEventListener("keydown", this.#onTabListKeyDown);

    for (const [i, individualCodeTab] of this.#codeTabs.entries()) {
      const buttonLabel = individualCodeTab.getAttribute("data-label") ?? "";

      individualCodeTab.setAttribute("aria-labelledby", `tab-${i}`);
      individualCodeTab.setAttribute("id", `tabPanel-${i}`);
      individualCodeTab.setAttribute("role", "tabpanel");

      const tabButton = document.createElement("button");
      tabButton.setAttribute("role", "tab");
      tabButton.id = `tab-${i}`;
      tabButton.setAttribute("aria-controls", `tabPanel-${i}`);
      tabButton.setAttribute("data-index", `${i}`);
      tabButton.textContent = buttonLabel;
      tabButton.addEventListener("click", this.#onTabButtonClick);

      tabList.appendChild(tabButton);
      this.#tabButtons = [...this.#tabButtons, tabButton];
    }

    this.#activeTabIndex = 0;
    this.#syncDisabledState();
    this.#renderTabState();
  }

  disconnectedCallback(): void {
    this.#tabList?.removeEventListener("keydown", this.#onTabListKeyDown);

    for (const tabButton of this.#tabButtons) {
      tabButton.removeEventListener("click", this.#onTabButtonClick);
    }
  }

  attributeChangedCallback(name: string): void {
    if (name === "alignment") {
      const alignmentValue = this.getAttribute("alignment") ?? "left";
      this.setAttribute("aligment", alignmentValue);
      return;
    }

    if (name === "disabled") {
      this.#syncDisabledState();
      return;
    }

    if (name === "aligment") {
      this.#renderTabState();
    }
  }

  /**
   * Selects a tab by a zero-based index.
   */
  selectTab(index: number): void {
    if (!Number.isInteger(index)) return;
    if (this.hasAttribute("disabled")) return;
    if (index < 0 || index >= this.#codeTabs.length) return;

    this.#activeTabIndex = index;
    this.#renderTabState();
  }

  #onTabButtonClick = (event: Event): void => {
    const currentTarget = event.currentTarget as HTMLButtonElement | null;
    const rawIndex = currentTarget?.getAttribute("data-index");
    if (!rawIndex) return;

    const index = Number.parseInt(rawIndex, 10);
    this.#selectTabAndFocus(index);
  };

  #onTabListKeyDown = (event: KeyboardEvent): void => {
    if (this.hasAttribute("disabled")) return;
    if (this.#tabButtons.length === 0) return;

    const key = event.key;
    const totalTabs = this.#tabButtons.length;
    const shouldHandle = ["ArrowRight", "ArrowLeft", "Home", "End", "Enter", " "].includes(key);
    if (!shouldHandle) return;

    event.preventDefault();

    if (key === "ArrowRight") {
      const nextIndex = (this.#activeTabIndex + 1) % totalTabs;
      this.#selectTabAndFocus(nextIndex);
      return;
    }

    if (key === "ArrowLeft") {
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

  #selectTabAndFocus(index: number): void {
    this.selectTab(index);
    this.#tabButtons.at(index)?.focus();
  }

  #renderTabState(): void {
    if (this.#tabButtons.length === 0) return;

    for (const [i, tabButton] of this.#tabButtons.entries()) {
      const isSelected = i === this.#activeTabIndex;
      tabButton.setAttribute("aria-selected", isSelected ? "true" : "false");
      tabButton.setAttribute("tabindex", isSelected ? "0" : "-1");
    }

    for (const [i, codeTab] of this.#codeTabs.entries()) {
      codeTab.hidden = i !== this.#activeTabIndex;
    }
  }

  #syncDisabledState(): void {
    const isDisabled = this.hasAttribute("disabled");

    for (const tabButton of this.#tabButtons) {
      tabButton.disabled = isDisabled;
      tabButton.setAttribute("aria-disabled", isDisabled ? "true" : "false");
    }

    for (const codeTab of this.#codeTabs) {
      codeTab.toggleAttribute("disabled", isDisabled);
      codeTab.setAttribute("aria-disabled", isDisabled ? "true" : "false");
    }
  }
}
