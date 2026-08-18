/**
 * Structural type for a consumer-supplied global Prism instance.
 */
interface PrismGlobal {
  highlightAllUnder: (node: Node) => void;
  languages: Record<string, unknown>;
}

/**
 * Narrows an unknown global to a Prism-like engine this library can drive.
 * @param value - Candidate global (usually globalThis.Prism).
 * @returns True when value exposes languages + highlightAllUnder.
 */
const isPrismLike = (value: unknown): value is PrismGlobal =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as PrismGlobal).highlightAllUnder === "function" &&
  typeof (value as PrismGlobal).languages === "object";

/**
 * Snapshot of globalThis.Prism taken at THIS module's evaluation — which,
 * given import order in prism-adapter.mts, happens BEFORE the bundled
 * prismjs core factory executes its unconditional `window.Prism = _`
 * assignment. Undefined when the page had no Prism global.
 */
const rawPrism = (globalThis as { Prism?: unknown }).Prism;
/**
 *
 */
const snapshot = isPrismLike(rawPrism) ? rawPrism : undefined;

/**
 * Returns the consumer's pre-clobber Prism global, if one existed.
 * @returns The snapshotted instance, or undefined.
 */
const readPrismGlobalSnapshot = (): PrismGlobal | undefined => snapshot;

export { isPrismLike, readPrismGlobalSnapshot };
