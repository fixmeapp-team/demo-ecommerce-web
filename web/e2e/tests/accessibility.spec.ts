import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import type { AxeResults } from "axe-core";
import { expect, test } from "../support/shop-test.ts";

const axePath = fileURLToPath(import.meta.resolve("axe-core/axe.min.js"));

async function listSeriousProblems(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  const { violations: foundProblems } = await page.evaluate(() =>
    (globalThis as unknown as { axe: { run: () => Promise<AxeResults> } }).axe.run(),
  );
  return foundProblems
    .filter(({ impact: problemImpact }) => problemImpact === "serious" || problemImpact === "critical")
    .map(({ id: ruleName, nodes: foundNodes }) => `${ruleName}: ${foundNodes[0]?.html ?? ""}`);
}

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
  const adminPage = await openAs(shopApi.adminToken);
  const checkedPages: [Page, string, string][] = [
    [visitorPage, "/", texts.catalog.newestProducts],
    [visitorPage, `/products/${newProduct.id}`, texts.cart.addProduct],
    [customerPage, "/cart", texts.cart.checkOut],
    [customerPage, "/checkout", texts.checkout.placeOrder],
    [adminPage, "/admin/products", texts.adminCatalog.stateShown],
  ];
  for (const [page, pagePath, expectedText] of checkedPages) {
    await page.goto(pagePath);
    await expect(page.getByText(expectedText).locator("visible=true").first()).toBeVisible();
    expect(await listSeriousProblems(page), pagePath).toEqual([]);
  }
});
