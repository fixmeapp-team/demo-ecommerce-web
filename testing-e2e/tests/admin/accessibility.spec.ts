import { expectNoSeriousProblems } from "../../support/accessibility.ts";
import { adminAddress } from "../../support/settings.ts";
import { test } from "../../support/shop-test.ts";

test("the main pages have no serious accessibility problems", async ({ openAdmin, shopApi, texts }) => {
  const newProduct = await shopApi.createProduct(5);
  const adminPage = await openAdmin();
  for (const [pagePath, expectedText] of [
    ["/products", texts.adminCatalog.market],
    [`/products/${newProduct.id}`, texts.adminCatalog.partsHint],
    ["/users", texts.adminUser.stateActive],
    ["/markets", texts.adminCatalog.savePart("International")],
    ["/changes", texts.adminChange.doneBy],
  ] as const) {
    await expectNoSeriousProblems(adminPage, adminAddress + pagePath, expectedText);
  }
});
