import type { Page } from "@playwright/test";
import { expectNoSeriousProblems } from "../../support/accessibility.ts";
import { test } from "../../support/shop-test.ts";

test("the main pages have no serious accessibility problems", async ({
  openAs,
  page: visitorPage,
  shopApi,
  texts,
}) => {
  const newProduct = await shopApi.createProduct(5);
  const testCustomer = await shopApi.createCustomer();
  await shopApi.fillCart(testCustomer, newProduct.id);
  const customerPage = await openAs(testCustomer.accessToken);
  const checkedPages: [Page, string, string][] = [
    [visitorPage, "/", texts.catalog.newestProducts],
    [visitorPage, `/products/${newProduct.id}`, texts.cart.addProduct],
    [customerPage, "/cart", texts.cart.checkOut],
    [customerPage, "/checkout", texts.checkout.placeOrder],
  ];
  for (const [page, pagePath, expectedText] of checkedPages) {
    await expectNoSeriousProblems(page, pagePath, expectedText);
  }
});
