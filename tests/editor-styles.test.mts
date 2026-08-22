import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { Window } from "happy-dom";

import { injectEditorStyles } from "@/utils/editor-styles.mts";

// Mock the hsInEditor flag to simulate the editor environment
Object.defineProperty(window, "hsInEditor", {
  value: true,
  writable: true,
});

describe("injectEditorStyles", () => {
  describe("scenario 1: no-arg call uses global document", () => {
    it("installs stylesheet on global document", () => {
      const before = document.adoptedStyleSheets.length;
      injectEditorStyles();
      const after = document.adoptedStyleSheets.length;
      expect(after).toBeGreaterThan(before);
    });

    it("multiple no-arg calls are idempotent (WeakMap hit)", () => {
      injectEditorStyles();
      injectEditorStyles();
      const count = document.adoptedStyleSheets.filter(
        (s) => s.cssRules.length > 0 && s.cssRules[0]?.cssText?.includes?.("hs-inline-edit"),
      ).length;
      // Only one install should exist
      expect(count).toBe(1);
    });
  });

  describe("scenario 4: per-document idempotency A→B→A", () => {
    it("installs once per document regardless of call order", () => {
      const winA = new Window();
      const winB = new Window();
      const docA = winA.document;
      const docB = winB.document;

      // Set hsInEditor on each window
      Object.defineProperty(winA, "hsInEditor", { value: true, writable: true });
      Object.defineProperty(winB, "hsInEditor", { value: true, writable: true });

      const lenA0 = docA.adoptedStyleSheets.length;
      const lenB0 = docB.adoptedStyleSheets.length;

      injectEditorStyles(docA); // A: first install
      injectEditorStyles(docB); // B: first install
      injectEditorStyles(docA); // A: idempotent no-op

      // A should have exactly 1 new sheet (first call), not 2
      expect(docA.adoptedStyleSheets.length).toBe(lenA0 + 1);
      // B should have exactly 1 new sheet
      expect(docB.adoptedStyleSheets.length).toBe(lenB0 + 1);
    });

    it("idempotent: calling same doc twice adds only one sheet", () => {
      const win = new Window();
      Object.defineProperty(win, "hsInEditor", { value: true, writable: true });
      const doc = win.document;
      const before = doc.adoptedStyleSheets.length;
      injectEditorStyles(doc);
      injectEditorStyles(doc);
      injectEditorStyles(doc);
      expect(doc.adoptedStyleSheets.length).toBe(before + 1);
    });
  });

  describe("scenario 6: degrade without adoptedStyleSheets", () => {
    it("falls back to <style> element in document head when adoptedStyleSheets throws", () => {
      const appendChild = vi.fn();
      const stubDoc = {
        defaultView: { hsInEditor: true },
        createElement(tag: string) {
          if (tag === "style") {
            return {
              setAttribute() {},
              textContent: "",
              get sheet() { return null; },
              sheet: null,
            };
          }
          return { ownerDocument: stubDoc };
        },
        head: { appendChild, querySelector() { return null; } },
        adoptedStyleSheets: {
          set length(_) { throw new DOMException("Not allowed"); },
          get length() { return 0; },
          push() { throw new DOMException("Not allowed"); },
          splice() { throw new DOMException("Not allowed"); },
        },
      } as unknown as Document;

      // Should not throw
      expect(() => injectEditorStyles(stubDoc)).not.toThrow();

      // A <style> element should have been appended to stubDoc.head
      expect(appendChild).toHaveBeenCalledTimes(1);
    });

    it("does not throw when adoptedStyleSheets is undefined", () => {
      const appendChild = vi.fn();
      const noSheetsDoc = {
        defaultView: { hsInEditor: true },
        createElement(tag: string) {
          if (tag === "style") {
            return {
              setAttribute() {},
              textContent: "",
              get sheet() { return null; },
              sheet: null,
            };
          }
          return { ownerDocument: noSheetsDoc };
        },
        head: {
          appendChild,
          querySelector() { return null; },
        },
      } as unknown as Document;

      expect(() => injectEditorStyles(noSheetsDoc)).not.toThrow();
      expect(appendChild).toHaveBeenCalledTimes(1);
    });
  });
});
