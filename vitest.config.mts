import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  resolve: {
    alias: { "@": resolve(new URL("./src", import.meta.url).pathname) },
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
