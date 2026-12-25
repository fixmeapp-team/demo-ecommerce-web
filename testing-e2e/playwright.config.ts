import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";
import { reportFolder } from "./support/report-folder.ts";
import { adminAddress, adminPort, apiAddress, siteAddress, sitePort } from "./support/settings.ts";
import type { TestLanguage } from "./support/shop-test.ts";

const webFolder = fileURLToPath(new URL("../web", import.meta.url));
const isOnServer = Boolean(process.env.CI);

/**
 * `TEST_APP=admin` or `shop` tests one app. A folder as an argument is not enough: the last tests
 * wait for the projects before them, and Playwright runs those in full.
 */
const testApp = process.env.TEST_APP ?? "";

const desktopDevice = devices["Desktop Chrome"];
const phoneDevice = { ...devices["Pixel 7"], viewport: { width: 360, height: 740 } };
/** The engine of Safari. */
const macDevice = devices["Desktop Safari"];
const iphoneDevice = devices["iPhone 15"];
const vietnamVisitor = { locale: "vi-VN", testLanguage: "vi" } as const;
/** Gets the market International. Runs the journeys that differ there. */
const worldVisitor = { locale: "en-US", testLanguage: "en" } as const;
const WORLD_TESTS = ["**/shop/buying.spec.ts", "**/shop/markets.spec.ts"];
/** What differs most between browsers: layout, cookies, and what a page may load. */
const WEBKIT_SHOP_TESTS = ["accessibility", "buying", "foreign-code", "markets"].map(
  (fileName) => `**/shop/${fileName}.spec.ts`,
);
const WEBKIT_ADMIN_TESTS = ["accessibility", "session", "users"].map(
  (fileName) => `**/admin/${fileName}.spec.ts`,
);
/** Changes the markets of the whole shop, so it runs alone, after all others. */
const LAST_TESTS = "**/admin/manage-markets.spec.ts";

/** `BASE_URL` chooses the backend. The tests know nothing about it. */
export default defineConfig<TestLanguage>({
  testDir: "./tests",
  outputDir: "./results",
  globalSetup: "./support/check-backend.ts",
  // The pattern is compared with the path of the file, among others.
  ...(testApp === "" ? {} : { grep: new RegExp(String.raw`\b${testApp}/`) }),
  fullyParallel: true,
  forbidOnly: isOnServer,
  retries: isOnServer ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [
    ["list"],
    ["./support/scenario-report/scenario-reporter.ts", { outputFolder: reportFolder }],
    ["html", { outputFolder: `${reportFolder}/technical`, open: "never" }],
  ],
  use: {
    baseURL: siteAddress,
    timezoneId: "Asia/Ho_Chi_Minh",
    // For the report.
    screenshot: "on",
    trace: "retain-on-failure",
  },
  // The production builds, as customers and admins get them. The backends allow these addresses to call them.
  webServer: [
    { appMode: "production", appPort: sitePort, appAddress: siteAddress },
    { appMode: "admin", appPort: adminPort, appAddress: adminAddress },
  ].map(({ appMode, appPort, appAddress }) => {
    const appOptions = `--mode ${appMode} --outDir ../testing-e2e/site/${appMode}`;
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
      testIgnore: LAST_TESTS,
      use: { ...desktopDevice, ...vietnamVisitor },
    },
    {
      name: "phone",
      testIgnore: LAST_TESTS,
      use: { ...phoneDevice, ...vietnamVisitor },
    },
    { name: "desktop-abroad", testMatch: WORLD_TESTS, use: { ...desktopDevice, ...worldVisitor } },
    { name: "phone-abroad", testMatch: WORLD_TESTS, use: { ...phoneDevice, ...worldVisitor } },
    { name: "phone-webkit", testMatch: WEBKIT_SHOP_TESTS, use: { ...iphoneDevice, ...vietnamVisitor } },
    { name: "desktop-webkit", testMatch: WEBKIT_ADMIN_TESTS, use: { ...macDevice, ...vietnamVisitor } },
    {
      name: "manage-markets",
      testMatch: LAST_TESTS,
      dependencies: ["desktop", "phone", "desktop-abroad", "phone-abroad", "phone-webkit", "desktop-webkit"],
      use: { ...desktopDevice, ...vietnamVisitor },
    },
  ],
});
