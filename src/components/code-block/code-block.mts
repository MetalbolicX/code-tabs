/**
 * <code-block> custom element - The container where <code-tab> elements reside.
 */
export class CodeBlock extends HTMLElement {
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
        .code-block__tablist button{
          appearance:none;
          border-width:0;
          background:var(--activeColor);
          padding:15px;
          color:#fff;
          border-right:1px solid var(--activeColor);
        }
        .code-block__tablist button:last-of-type{
          border-right:0;
        }
        .code-block__tablist button[aria-selected="true"]{
          background:var(--inactiveColor);
        }
      </style>
      <section class="code-block">
          <div class="code-block__tablist" role="tablist" aria-label="Code Example"></div>
          <slot></slot>
      </section>
    `;

    const fragment = document.createRange().createContextualFragment(templateHTML);
    this.shadowRoot.appendChild(fragment);

    const tabList = this.shadowRoot.querySelector(".code-block__tablist");
    const codeTabs = this.querySelectorAll("code-tab");

    if (!tabList) return;

    // Use Array.from for iterating over NodeList elements
    for (const [i, individualCodeTab] of Array.from(codeTabs).entries()) {
      const buttonLabel = individualCodeTab.getAttribute("data-label") ?? "";

      individualCodeTab.setAttribute("aria-labelledby", `tab-${i}`);
      individualCodeTab.setAttribute("id", `tabPanel-${i}`);

      const tabButton = document.createElement("button");
      tabButton.setAttribute("role", "tab");
      tabButton.id = `tab-${i}`;
      tabButton.setAttribute("aria-controls", `tabPanel-${i}`);
      tabButton.textContent = buttonLabel;

      if (i === 0) {
        tabButton.setAttribute("aria-selected", "true");
      } else {
        (individualCodeTab as HTMLElement).hidden = true;
      }

      tabList.appendChild(tabButton);
    }

    this.#attachTabListeners(this.shadowRoot);
  }

  /**
   * Handles click events and tab switching logic
   */
  #attachTabListeners(shadowRoot: ShadowRoot): void {
    const tabButtons = Array.from(shadowRoot.querySelectorAll("button[role='tab']"));

    for (const tabButton of tabButtons) {
      tabButton.addEventListener("click", () => {
        const activeTabPanelId = tabButton.getAttribute("aria-controls");
        if (!activeTabPanelId) return;

        const activeCodeTab = this.querySelector(`#${activeTabPanelId}`) as HTMLElement | null;
        if (!activeCodeTab) return;

        // Deselect all buttons
        for (const btn of tabButtons) {
          btn.setAttribute("aria-selected", "false");
        }
        
        // Select clicked button
        tabButton.setAttribute("aria-selected", "true");

        // Hide all inactive tabs
        const inactiveTabs = Array.from(this.querySelectorAll(`code-tab:not(#${activeTabPanelId})`));
        for (const inactiveTab of inactiveTabs) {
          (inactiveTab as HTMLElement).hidden = true;
        }

        // Show active tab
        activeCodeTab.hidden = false;
      });
    }
  }
}