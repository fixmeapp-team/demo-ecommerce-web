import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";
import { apiAddress, siteAddress, sitePort } from "./support/settings.ts";
import type { TestLanguage } from "./support/shop-test.ts";

const webFolder = fileURLToPath(new URL("..", import.meta.url));
const isOnServer = Boolean(process.env.CI);

/** `BASE_URL` chooses the backend. The tests know nothing about it. */
export default defineConfig<TestLanguage>({
  testDir: "./tests",
  outputDir: "./results",
  globalSetup: "./support/check-backend.ts",
  fullyParallel: true,
  forbidOnly: isOnServer,
  retries: isOnServer ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { outputFolder: "./report", open: "never" }]],
  use: {
    baseURL: siteAddress,
    timezoneId: "Asia/Ho_Chi_Minh",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  // The production build, as customers get it. The backends allow this address to call them.
  webServer: {
    cwd: webFolder,
    command: `npx vite build --outDir e2e/site --emptyOutDir --logLevel warn && npx vite preview --outDir e2e/site --port ${sitePort} --strictPort`,
    env: { VITE_API_URL: apiAddress },
    url: siteAddress,
    timeout: 60_000,
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], locale: "vi-VN", testLanguage: "vi" },
    },
    {
      name: "phone",
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 360, height: 740 },
        locale: "vi-VN",
        testLanguage: "vi",
      },
    },
    {
      name: "english",
      testMatch: "buying.spec.ts",
      use: { ...devices["Desktop Chrome"], locale: "en-US", testLanguage: "en" },
    },
  ],
});
