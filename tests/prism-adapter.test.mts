import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Unit tests for the deferred highlighting behavior in PrismAdapter (global path).
 *
 * These tests exercise the polling loop that waits for grammars to arrive
 * via the autoloader or post-upgrade registerLanguage calls.
 */
describe("PrismAdapter deferred highlighting", () => {
  // The adapter module is imported lazily so we can stub globalThis.Prism first.
  let prismAdapter: typeof import("@/highlighting/adapters/prism-adapter.mts").prismAdapter;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    // Import the adapter after fake timers are active.
    ({ prismAdapter } = await import("@/highlighting/adapters/prism-adapter.mts"));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("global Prism with autoloader — grammar arrives mid-polling", () => {
    it("returns 'pending' immediately and triggers highlightElement to start autoloader", async () => {
      // Arrange: fake global Prism with autoloader plugin present but no elixir grammar yet.
      const highlightElementSpy = vi.fn();
      const fakeGlobalPrism = {
        languages: {} as Record<string, unknown>,
        highlightElement: highlightElementSpy,
        plugins: { autoloader: {} }, // cue: enter deferred path
      };
      vi.stubGlobal("Prism", fakeGlobalPrism);

      // Create minimal DOM fixtures the adapter needs.
      const root = document.createElement("div");
      const codeElement = document.createElement("code");

      // Act: highlight() returns 'pending' immediately while polling runs in background.
      const result = await prismAdapter.highlight({
        root,
        codeElement,
        language: "elixir",
      });

      // Assert: returned 'pending' immediately (polling is fire-and-forget).
      expect(result).toBe("pending");

      // Assert: highlightElement called once immediately (triggers autoloader).
      expect(highlightElementSpy).toHaveBeenCalledTimes(1);

      // Assert: className is set to the language (not 'none').
      expect(codeElement.className).toBe("language-elixir");
    });

    it("re-highlights when grammar arrives mid-polling (via fire-and-forget loop)", async () => {
      // Arrange: fake global Prism with autoloader plugin present but no elixir grammar yet.
      const highlightElementSpy = vi.fn();
      const fakeGlobalPrism = {
        languages: {} as Record<string, unknown>,
        highlightElement: highlightElementSpy,
        plugins: { autoloader: {} },
      };
      vi.stubGlobal("Prism", fakeGlobalPrism);

      const root = document.createElement("div");
      const codeElement = document.createElement("code");

      // Act: start highlight (resolves 'pending' immediately).
      const result = await prismAdapter.highlight({
        root,
        codeElement,
        language: "elixir",
      });
      expect(result).toBe("pending");

      // Grammar not there yet — highlightElement called once (initial trigger).
      expect(highlightElementSpy).toHaveBeenCalledTimes(1);

      // Install grammar mid-polling.
      fakeGlobalPrism.languages.elixir = {};

      // Advance past one 100ms poll interval — the fire-and-forget loop
      // detects grammar arrival and calls highlightElement again.
      await vi.advanceTimersByTimeAsync(110);

      // Second highlightElement call after grammar arrived.
      expect(highlightElementSpy).toHaveBeenCalledTimes(2);
    });

    it("resolves 'highlighted' synchronously when grammar is already present", async () => {
      // Arrange: grammar already loaded before highlight() is called.
      const highlightElementSpy = vi.fn();
      const fakeGlobalPrism = {
        languages: { elixir: {} } as Record<string, unknown>,
        highlightElement: highlightElementSpy,
        plugins: { autoloader: {} },
      };
      vi.stubGlobal("Prism", fakeGlobalPrism);

      const root = document.createElement("div");
      const codeElement = document.createElement("code");

      // Act: no polling needed — grammar already available.
      const result = await prismAdapter.highlight({
        root,
        codeElement,
        language: "elixir",
      });

      // Assert: resolved synchronously to 'highlighted', no polling needed.
      expect(result).toBe("highlighted");
      expect(highlightElementSpy).toHaveBeenCalledTimes(1);
      expect(codeElement.className).toBe("language-elixir");
    });
  });
});
