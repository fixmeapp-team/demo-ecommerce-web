import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";
import { adminAddress, adminPort, apiAddress, siteAddress, sitePort } from "./support/settings.ts";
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
  // The production builds, as customers and admins get them. The backends allow these addresses to call them.
  webServer: [
    { appMode: "production", appPort: sitePort, appAddress: siteAddress },
    { appMode: "admin", appPort: adminPort, appAddress: adminAddress },
  ].map(({ appMode, appPort, appAddress }) => {
    const appOptions = `--mode ${appMode} --outDir e2e/site/${appMode}`;
    return {
      cwd: webFolder,
      command: `npx vite build ${appOptions} --emptyOutDir --logLevel warn && npx vite preview ${appOptions} --port ${appPort} --strictPort`,
      env: { VITE_API_URL: apiAddress, VITE_SHOP_URL: siteAddress },
      url: appAddress,
      timeout: 60_000,
    };
  }),
  projects: [
    {
      name: "desktop",
      testIgnore: "manage-markets.spec.ts",
      use: { ...devices["Desktop Chrome"], locale: "vi-VN", testLanguage: "vi" },
    },
    {
      name: "phone",
      testIgnore: "manage-markets.spec.ts",
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 360, height: 740 },
        locale: "vi-VN",
        testLanguage: "vi",
      },
    },
    {
      name: "english",
      testMatch: ["buying.spec.ts", "markets.spec.ts"],
      use: { ...devices["Desktop Chrome"], locale: "en-US", testLanguage: "en" },
    },
    {
      // Changes the markets of the whole shop, so it runs alone, after all others.
      name: "manage-markets",
      testMatch: "manage-markets.spec.ts",
      dependencies: ["desktop", "phone", "english"],
      use: { ...devices["Desktop Chrome"], locale: "vi-VN", testLanguage: "vi" },
    },
  ],
});
