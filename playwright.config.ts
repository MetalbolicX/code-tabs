import { defineConfig, devices } from "@playwright/test";

const PORT_DEV = 5173;
const PORT_ARTIFACT = 4174;

export default defineConfig({
  testDir: "./tests-e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT_DEV}`,
    trace: "on-first-retry",
    permissions: ["clipboard-read", "clipboard-write"],
  },
  webServer: [
    {
      command: `pnpm dev --port ${PORT_DEV}`,
      url: `http://localhost:${PORT_DEV}`,
      timeout: 60_000,
      reuseExistingServer: !process.env.CI,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      command: `pnpm run tsdown:build && pnpm exec serve -l ${PORT_ARTIFACT} --no-clipboard .`,
      url: `http://localhost:${PORT_ARTIFACT}`,
      timeout: 180_000,
      reuseExistingServer: !process.env.CI,
      stdout: "ignore",
      stderr: "pipe",
    },
  ],
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
});
