import type { Page } from "@playwright/test";
import { englishTexts } from "../../../web/src/shared/language/text-en.ts";
import { vietnameseTexts } from "../../../web/src/shared/language/text-vi.ts";
import { fillAddress, fillWorldAddress } from "../../support/page-steps.ts";
import { expect, test } from "../../support/shop-test.ts";

const VIETNAM_PRICE = /^125\.000\s₫$/;
const WORLD_PRICE = "$19.99";

/** The switch is the only part of the header that says the same in both languages: the short names. */
const switchMarket = (page: Page, marketCode: string) =>
  page.getByRole("banner").getByRole("combobox").selectOption(marketCode);

test("visitors get the market of their browser, and can switch", async ({ page, shopApi, testLanguage }) => {
  const newProduct = await shopApi.createProduct(5);
  const [vietnamListing, worldListing] = newProduct.listings;
  const checkVietnam = async () => {
    await expect(page.getByRole("heading", { name: vietnamListing?.name ?? "" })).toBeVisible();
    await expect(page.getByText(VIETNAM_PRICE)).toBeVisible();
    await expect(page.getByText(WORLD_PRICE)).toBeHidden();
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  };
  const checkWorld = async () => {
    await expect(page.getByRole("heading", { name: worldListing?.name ?? "" })).toBeVisible();
    await expect(page.getByText(WORLD_PRICE, { exact: true })).toBeVisible();
    await expect(page.getByText(VIETNAM_PRICE)).toBeHidden();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  };
  const isVietnamese = testLanguage === "vi";
  const [ownMarket, otherMarket] = isVietnamese ? ["vn", "intl"] : ["intl", "vn"];

  // An address from before there were markets.
  await page.goto(`/products/${newProduct.id}`);
  await expect(page).toHaveURL(`/${ownMarket}/products/${newProduct.id}`);
  await (isVietnamese ? checkVietnam() : checkWorld());
  await switchMarket(page, otherMarket ?? "");
  await expect(page).toHaveURL(`/${otherMarket}/products/${newProduct.id}`);
  await (isVietnamese ? checkWorld() : checkVietnam());

  // The choice is kept for addresses without a market, and Back leads to the first one.
  await page.goBack();
  await (isVietnamese ? checkVietnam() : checkWorld());
  await page.goto("/");
  await expect(page).toHaveURL(`/${otherMarket}`);
});

test("a shared link opens the market it is from", async ({ page, shopApi, testLanguage }) => {
  const newProduct = await shopApi.createProduct(5);
  const sharedMarket = testLanguage === "vi" ? "intl" : "vn";
  await page.goto(`/${sharedMarket}/products/${newProduct.id}`);
  await expect(page.getByText(sharedMarket === "intl" ? WORLD_PRICE : VIETNAM_PRICE)).toBeVisible();
});

test("a slow answer of one market is never shown in the other", async ({ page, shopApi }) => {
  const newProduct = await shopApi.createProduct(5);
  const [vietnamListing, worldListing] = newProduct.listings;
  await page.route("**/v1/products?*", async (apiRoute) => {
    if (apiRoute.request().headers()["x-market"] === "vn") {
      await new Promise((resolveWait) => setTimeout(resolveWait, 1500));
    }
    // The page may be gone by now.
    await apiRoute.continue().catch(() => {});
  });
  await page.goto(`/vn/products?q=${newProduct.sku}`);
  await switchMarket(page, "intl");
  await expect(page.getByRole("link", { name: worldListing?.name ?? "" })).toBeVisible();
  await page.waitForTimeout(2000);
  await expect(page.getByText(vietnamListing?.name ?? "")).toBeHidden();
  await expect(page.getByText(VIETNAM_PRICE)).toBeHidden();
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("a guest fills a cart in each market, and has both after signing in", async ({ page, shopApi }) => {
  const newProduct = await shopApi.createProduct(5);
  const testCustomer = await shopApi.createCustomer();
  const addTo = async (marketCode: string) => {
    await page.goto(`/${marketCode}/products/${newProduct.id}`);
    // The button is the first one in the article after the quantity, whatever the language.
    await page.getByRole("article").getByRole("button").last().click();
    await expect(page.getByRole("banner").getByRole("link", { name: /: 1/ })).toBeVisible();
  };
  await addTo("vn");
  await addTo("intl");
  await page.evaluate(
    (savedToken) => localStorage.setItem("demo-shop.access-token", savedToken),
    testCustomer.accessToken,
  );
  for (const [marketCode, shownPrice] of [
    ["intl", WORLD_PRICE],
    ["vn", VIETNAM_PRICE],
  ] as const) {
    await page.goto(`/${marketCode}/cart`);
    await expect(page.getByText(shownPrice).first()).toBeVisible();
    await expect(page.locator(`a[href="/${marketCode === "vn" ? "intl" : "vn"}/cart"]`)).toBeVisible();
  }
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes("guest")))).toEqual(
    [],
  );
});

test("switching in the middle of the checkout keeps both carts", async ({ openAs, shopApi }) => {
  const newProduct = await shopApi.createProduct(5);
  const testCustomer = await shopApi.createCustomer();
  await shopApi.fillCart(testCustomer, newProduct.id, 2, "vn");
  await shopApi.fillCart(testCustomer, newProduct.id, 1, "intl");
  const page = await openAs(testCustomer.accessToken);
  await page.goto("/vn/checkout");
  await fillAddress(page, vietnameseTexts);
  await switchMarket(page, "intl");

  await expect(page).toHaveURL("/intl/checkout");
  await fillWorldAddress(page, englishTexts);
  await expect(page.getByText(WORLD_PRICE).first()).toBeVisible();
  await page.getByRole("button", { name: englishTexts.checkout.placeOrder }).click();
  await expect(page.getByText(englishTexts.payment.demoNotice)).toBeVisible();

  // The order took what was in the cart of its market, and nothing from the other.
  await page.goto("/intl/cart");
  await expect(page.getByText(englishTexts.cart.isEmpty)).toBeVisible();
  await page.goto("/vn/cart");
  await expect(page.getByText(/^250\.000\s₫$/).first()).toBeVisible();
  await expect(page.getByRole("link", { name: vietnameseTexts.cart.linkLabel(2) })).toBeVisible();
});
