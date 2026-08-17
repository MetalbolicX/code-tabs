import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";

describe("bundle artifact", () => {
  const distMjs = "dist/index.mjs";

  describe.skipIf(!existsSync(distMjs))("dist/index.mjs", () => {
    it("does not contain import.meta.glob (npm consumers use webpack/esbuild/plain ESM)", async () => {
      /**
       * import.meta.glob is a Vite/Rollup feature. The library ships via tsdown
       * (Rolldown) to npm consumers who may use webpack, esbuild, or plain ESM.
       * The glob expression must be resolved at build time — it cannot be shipped
       * as a runtime call.
       */
      const { readFileSync } = await import("node:fs");
      const content = readFileSync(distMjs, "utf-8");
      expect(content).not.toContain("import.meta.glob");
    });
  });
});
