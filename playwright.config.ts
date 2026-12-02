import { defineConfig, devices } from "@playwright/test";

const port = 18_765;

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  use: {
    ...devices["Desktop Chrome"],
    channel: process.env.PERIGEE_BROWSER || "chrome",
    baseURL: `http://127.0.0.1:${port}`,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `node .build/apps/server/cli.js serve --port ${port} --db .build/browser-${process.pid}.sqlite3`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    timeout: 20_000,
  },
});
