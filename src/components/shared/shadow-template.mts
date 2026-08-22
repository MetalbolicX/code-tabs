/**
 * Attaches an open shadow root to the element. Idempotent per element.
 * @param element - The element to attach a shadow root to.
 * @returns The attached or existing shadow root.
 */
export /**
        *
        */
const attachShadowRoot = (element: HTMLElement): ShadowRoot => {
  if (element.shadowRoot) {
    return element.shadowRoot;
  }
  return element.attachShadow({ mode: "open" });
};

/**
 * Replaces the shadow root's children with the parsed template markup.
 * Uses createContextualFragment for safe HTML injection (no innerHTML).
 * @param shadowRoot - The shadow root to render into.
 * @param templateHTML - The HTML template string to inject.
 */
export /**
        *
        */
const renderShadowTemplate = (
  shadowRoot: ShadowRoot,
  templateHTML: string,
): void => {
  shadowRoot.replaceChildren();
  shadowRoot.appendChild(
    shadowRoot.ownerDocument.createRange().createContextualFragment(templateHTML),
  );
};

/**
 * Syncs the disabled/aria-disabled flags onto one element.
 * Only sets the disabled property if the element supports it (button-like elements).
 * @param element - The element to sync disabled state onto.
 * @param isDisabled - Whether the element should be disabled.
 */
export /**
        *
        */
const syncDisabledFlag = (
  element: HTMLElement & { disabled?: boolean },
  isDisabled: boolean,
): void => {
  if ("disabled" in element) {
    element.disabled = isDisabled;
  }
  element.setAttribute("aria-disabled", isDisabled ? "true" : "false");
};
