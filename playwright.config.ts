import { defineConfig } from "@playwright/test";
import { resolve } from "node:path";

export default defineConfig({
  testDir: "./browser-tests",
  workers: 1,
  fullyParallel: false,
  use: {
    baseURL: "http://127.0.0.1:5174",
    viewport: { width: 1512, height: 1000 },
    reducedMotion: "reduce",
    channel: "chromium",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:5174/api/health",
    env: {
      SHIFTPLAN_API_PORT: "8002",
      SHIFTPLAN_WEB_PORT: "5174",
      SHIFTPLAN_DB: resolve(`artifacts/acceptance-${process.pid}.sqlite`),
    },
    reuseExistingServer: false,
    timeout: 30_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
  },
});
