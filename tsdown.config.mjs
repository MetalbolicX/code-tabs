import { defineConfig } from "tsdown";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(fileURLToPath(import.meta.url), "..");

export default defineConfig({
  entry: resolve(projectRoot, "src/index.mts"),
  format: ["es", "cjs", "umd"],
  platform: "browser",
  minify: true,
  dts: true,
  tsconfig: resolve(projectRoot, "tsconfig.json"),
  outDir: resolve(projectRoot, "dist"),
  fixedExtension: true,
  deps: {
    alwaysBundle: ["prismjs", /^prismjs\//],
  },
  outputOptions: {
    name: "CodeTabs",
  },
});