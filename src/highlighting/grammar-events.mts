/**
 * Listener invoked when a grammar loader is registered at runtime.
 */
type GrammarRegisteredListener = (language: string) => void;

/**
 *
 */
const listeners = new Set<GrammarRegisteredListener>();

/**
 * Subscribes to grammar-registration notifications.
 * @param listener - Called with the registered language name.
 * @returns An unsubscribe function.
 */
const onGrammarRegistered = (listener: GrammarRegisteredListener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * Notifies all subscribers that a grammar loader was registered.
 * Iterates a copy so listeners may unsubscribe mid-notification; a throwing
 * listener is isolated and never breaks the others.
 * @param language - The registered language name.
 */
const notifyGrammarRegistered = (language: string): void => {
  for (/**
        *
        */
  const listener of [...listeners]) {
    try {
      listener(language);
    } catch (error) {
      console.error("[code-tabs] grammar-registered listener failed.", error);
    }
  }
};

export { notifyGrammarRegistered, onGrammarRegistered };
