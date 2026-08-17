import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  resolve: {
    alias: { "@": resolve(new URL("./src", import.meta.url).pathname) },
  },
  test: {
    environment: "happy-dom",
    include: ["tests/**/*.test.mts"],
  },
});
