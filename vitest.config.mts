import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  resolve: {
    alias: { "@": resolve(new URL("./src", import.meta.url).pathname) },
  },
  coverage: {
    provider: "v8",
    reporter: ["text"],
    thresholds: {
      // TEMPORARY floors — measured on 7 targeted files (44% of suite)
      // on a memory-constrained host. CI should remeasure on a
      // resource-rich runner and raise to actual full-suite values.
      statements: 72,
      branches: 62,
      functions: 66,
      lines: 76,
    },
  },
  test: {
    environment: "happy-dom",
    include: ["tests/**/*.test.mts"],
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "**/tests-e2e/**",
    ],
    testTimeout: 30_000,
    environmentOptions: {
      happyDOM: {
        settings: {
          disableCSSFileLoading: true,
          handleDisabledFileLoadingAsSuccess: true,
        },
      },
    },
  },
});
