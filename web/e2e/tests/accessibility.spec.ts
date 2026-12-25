import type { Page } from "@playwright/test";
import { listSeriousProblems } from "../support/accessibility.ts";
import { adminAddress } from "../support/settings.ts";
import { expect, test } from "../support/shop-test.ts";

test("the main pages have no serious accessibility problems", async ({
  openAdmin,
  openAs,
  page: visitorPage,
  shopApi,
  texts,
}) => {
  const newProduct = await shopApi.createProduct(5);
  const testCustomer = await shopApi.createCustomer();
  await shopApi.fillCart(testCustomer, newProduct.id);
  const customerPage = await openAs(testCustomer.accessToken);
  const adminPage = await openAdmin();
  const checkedPages: [Page, string, string][] = [
    [visitorPage, "/", texts.catalog.newestProducts],
    [visitorPage, `/products/${newProduct.id}`, texts.cart.addProduct],
    [customerPage, "/cart", texts.cart.checkOut],
    [customerPage, "/checkout", texts.checkout.placeOrder],
    [adminPage, `${adminAddress}/products`, texts.adminCatalog.market],
    [adminPage, `${adminAddress}/products/${newProduct.id}`, texts.adminCatalog.partsHint],
    [adminPage, `${adminAddress}/users`, texts.adminUser.stateActive],
    [adminPage, `${adminAddress}/markets`, texts.adminCatalog.savePart("International")],
    [adminPage, `${adminAddress}/changes`, texts.adminChange.doneBy],
  ];
  for (const [page, pagePath, expectedText] of checkedPages) {
    await page.goto(pagePath);
    await expect(page.getByText(expectedText).locator("visible=true").first()).toBeVisible();
    expect(await listSeriousProblems(page), pagePath).toEqual([]);
  }
});
