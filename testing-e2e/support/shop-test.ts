import { test as baseTest, type BrowserContext, type Page } from "@playwright/test";
import { englishTexts, type InterfaceTexts } from "../../web/src/shared/language/text-en.ts";
import { vietnameseTexts } from "../../web/src/shared/language/text-vi.ts";
import { ADMIN_COOKIE } from "./admin-session.ts";
import { apiAddress } from "./settings.ts";
import { ShopApi } from "./shop-api.ts";

export type TestLanguage = { testLanguage: "vi" | "en" };

type ShopFixtures = {
  /** The texts of the interface in the language of the test. */
  texts: InterfaceTexts;
  shopApi: ShopApi;
  /** A page of its own browser, where somebody is signed in. */
  openAs: (accessToken: string) => Promise<Page>;
  /** The same in the admin app, with the session of the demo admin. */
  openAdmin: () => Promise<Page>;
  /** For the two above: a page error fails the test. */
  watchErrors: (page: Page) => Page;
  /** For the two above: a new browser with nobody signed in. Closed after the test. */
  openBrowser: () => Promise<BrowserContext>;
};

/** Product pictures come from another site, which the tests must not need. */
async function replacePictures(browserContext: BrowserContext) {
  await browserContext.route("https://placehold.co/**", (pictureRoute) =>
    pictureRoute.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#ddd"/></svg>',
    }),
  );
}

/** Playwright's `test` with what the shop needs. Fails when a page throws an error that nobody handles. */
export const test = baseTest.extend<ShopFixtures & TestLanguage & { pageErrors: Error[] }>({
  testLanguage: ["vi", { option: true }],
  texts: async ({ testLanguage }, provide) => provide(testLanguage === "vi" ? vietnameseTexts : englishTexts),
  shopApi: async ({}, provide) => {
    const shopApi = new ShopApi();
    await provide(shopApi);
    await shopApi.cleanUp();
  },
  pageErrors: [
    async ({}, provide) => {
      const pageErrors: Error[] = [];
      await provide(pageErrors);
      if (pageErrors.length > 0)
        throw new AggregateError(pageErrors, `A page failed: ${String(pageErrors[0])}`);
    },
    { auto: true },
  ],
  page: async ({ page, context, pageErrors }, provide) => {
    await replacePictures(context);
    page.on("pageerror", (pageError) => pageErrors.push(pageError));
    await provide(page);
  },
  watchErrors: async ({ pageErrors }, provide) => {
    await provide((page) => page.on("pageerror", (pageError) => pageErrors.push(pageError)));
  },
  openBrowser: async ({ browser, contextOptions }, provide) => {
    const openContexts: BrowserContext[] = [];
    await provide(async () => {
      const userContext = await browser.newContext(contextOptions);
      openContexts.push(userContext);
      await replacePictures(userContext);
      return userContext;
    });
    await Promise.all(openContexts.map((userContext) => userContext.close()));
  },
  openAs: async ({ openBrowser, watchErrors }, provide) => {
    await provide(async (accessToken) => {
      const userContext = await openBrowser();
      await userContext.addInitScript(
        (savedToken) => localStorage.setItem("demo-shop.access-token", savedToken),
        accessToken,
      );
      return watchErrors(await userContext.newPage());
    });
  },
  openAdmin: async ({ openBrowser, watchErrors }, provide) => {
    await provide(async () => {
      const userContext = await openBrowser();
      await userContext.addCookies([
        {
          name: ADMIN_COOKIE,
          value: process.env.E2E_ADMIN_COOKIE ?? "",
          domain: new URL(apiAddress).hostname,
          path: "/v1/admin",
          httpOnly: true,
          sameSite: "Strict",
        },
      ]);
      return watchErrors(await userContext.newPage());
    });
  },
});

export { expect } from "@playwright/test";
