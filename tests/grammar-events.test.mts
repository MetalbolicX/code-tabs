import { describe, expect, it, vi } from "vitest";

import {
  notifyGrammarRegistered,
  onGrammarRegistered,
} from "@/highlighting/grammar-events.mjs";

describe("grammar registration events", () => {
  it("notifies subscribers with the language name", () => {
    const heard: string[] = [];
    onGrammarRegistered((language) => heard.push(language));
    notifyGrammarRegistered("elixir");
    expect(heard).toEqual(["elixir"]);
  });

  it("unsubscribe stops notifications", () => {
    const listener = vi.fn();
    const unsubscribe = onGrammarRegistered(listener);
    unsubscribe();
    notifyGrammarRegistered("elixir");
    expect(listener).not.toHaveBeenCalled();
  });

  it("a throwing listener does not break other listeners", () => {
    const good = vi.fn();
    onGrammarRegistered(() => {
      throw new Error("boom");
    });
    onGrammarRegistered(good);
    notifyGrammarRegistered("rust");
    expect(good).toHaveBeenCalledWith("rust");
  });
});
