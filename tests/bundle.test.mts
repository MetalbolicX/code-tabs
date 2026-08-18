import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("bundle artifact", () => {
  const distMjs = "dist/index.mjs";
  const distDir = "dist";

  describe.skipIf(!existsSync(distMjs))("dist/index.mjs", () => {
    it("does not contain import.meta.glob (npm consumers use webpack/esbuild/plain ESM)", async () => {
      /**
       * import.meta.glob is a Vite/Rollup feature. The library ships via tsdown
       * (Rolldown) to npm consumers who may use webpack, esbuild, or plain ESM.
       * The glob expression must be resolved at build time — it cannot be shipped
       * as a runtime call.
       */
      const { readFileSync: rfs } = await import("node:fs");
      const content = rfs(distMjs, "utf-8");
      expect(content).not.toContain("import.meta.glob");
    });

    it("does not contain a bare 'prismjs' import specifier", async () => {
      /**
       * After Plan 011, prismjs is bundled (deps.alwaysBundle). The index.mjs must
       * not contain any quoted "prismjs", 'prismjs', or `prismjs` as a bare specifier.
       * Grammar chunks are referenced via relative URLs (./prism-*.mjs) which are fine.
       */
      const content = readFileSync(distMjs, "utf-8");
      expect(content).not.toContain('"prismjs"');
      expect(content).not.toContain("'prismjs'");
      expect(content).not.toContain("`prismjs`");
    });

    it("references grammar chunks by relative URL", async () => {
      /**
       * After bundling, Prism grammar loaders become dynamic import() calls with
       * relative chunk URLs like: () => import(`./prism-markup.min-C4XpxYJn.mjs`)
       * These must be relative (./prism-*) not bare (prism-*).
       */
      const content = readFileSync(distMjs, "utf-8");
      const relativeChunkImport = /import\(`\.\/prism-[a-z]+\.min-[^`]*\.mjs`\)/;
      expect(content).toMatch(relativeChunkImport);
    });
  });

  describe.skipIf(!existsSync(distMjs))("dist/ grammar chunks", () => {
    it("emits at least 20 grammar chunk files", async () => {
      /**
       * Plan 011 emits 21 grammar chunks (one per bundled Prism grammar).
       * This gate ensures the chunk split is active and no grammar is missed.
       */
      const files = readdirSync(distDir);
      const grammarChunks = files.filter((f) => /^prism-[a-z]+\.min-.*\.mjs$/.test(f));
      expect(grammarChunks.length).toBeGreaterThanOrEqual(20);
    });
  });
});
