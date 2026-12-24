import { test as baseTest, type BrowserContext, type Page } from "@playwright/test";
import { englishTexts, type InterfaceTexts } from "../../src/shared/language/text-en.ts";
import { vietnameseTexts } from "../../src/shared/language/text-vi.ts";
import { ShopApi } from "./shop-api.ts";

export type TestLanguage = { testLanguage: "vi" | "en" };

type ShopFixtures = {
  /** The texts of the interface in the language of the test. */
  texts: InterfaceTexts;
  shopApi: ShopApi;
  /** A page of its own browser, where somebody is signed in. */
  openAs: (accessToken: string) => Promise<Page>;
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
  openAs: async ({ browser, contextOptions, pageErrors }, provide) => {
    const openContexts: BrowserContext[] = [];
    await provide(async (accessToken) => {
      const userContext = await browser.newContext(contextOptions);
      openContexts.push(userContext);
      await replacePictures(userContext);
      await userContext.addInitScript(
        (savedToken) => localStorage.setItem("demo-shop.access-token", savedToken),
        accessToken,
      );
      const userPage = await userContext.newPage();
      userPage.on("pageerror", (pageError) => pageErrors.push(pageError));
      return userPage;
    });
    await Promise.all(openContexts.map((userContext) => userContext.close()));
  },
});

export { expect } from "@playwright/test";
