import { englishTexts } from "../../src/shared/language/text-en.ts";
import { vietnameseTexts } from "../../src/shared/language/text-vi.ts";
import { fillAddress } from "../support/page-steps.ts";
import { CUSTOMER_PASSWORD, makeCustomerEmail } from "../support/shop-api.ts";
import { expect, test } from "../support/shop-test.ts";

/** Every fixed text of the interface that is different in the other language. */
function listVietnameseTexts(): string[] {
  const listTexts = (textGroup: object): string[] =>
    Object.values(textGroup).flatMap((textValue: unknown) => {
      if (typeof textValue === "string") return [textValue];
      return typeof textValue === "object" && textValue !== null ? listTexts(textValue) : [];
    });
  const englishItems = new Set(listTexts(englishTexts));
  return listTexts(vietnameseTexts).filter((vietnameseText) => !englishItems.has(vietnameseText));
}

test("a guest fills the cart, signs up, orders and pays", async ({ page, shopApi, texts, testLanguage }) => {
  const newProduct = await shopApi.createProduct(5);
  const productName = newProduct.name[testLanguage] ?? newProduct.name.vi;
  const checkLanguage = async () => {
    if (testLanguage !== "en") return;
    const pageText = await page.locator("body").innerText();
    expect(listVietnameseTexts().filter((vietnameseText) => pageText.includes(vietnameseText))).toEqual([]);
  };

  await test.step("find the product", async () => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: texts.catalog.newestProducts })).toBeVisible();
    await checkLanguage();
    await page.getByRole("searchbox", { name: texts.catalog.searchLabel }).fill(newProduct.sku);
    await page.getByRole("button", { name: texts.catalog.searchButton }).click();
    await page.getByRole("link", { name: productName }).click();
    await expect(page.getByRole("heading", { name: productName })).toBeVisible();
    await checkLanguage();
  });

  await test.step("put two into the cart", async () => {
    await page.getByRole("button", { name: texts.common.increase }).click();
    await page.getByRole("button", { name: texts.cart.addProduct }).click();
    await page.getByRole("link", { name: texts.cart.linkLabel(2) }).click();
    await expect(page.getByRole("link", { name: productName })).toBeVisible();
    await checkLanguage();
    await page.getByRole("link", { name: texts.cart.checkOut, exact: true }).click();
  });

  await test.step("create an account", async () => {
    await checkLanguage();
    await page.getByRole("link", { name: texts.account.signUp }).click();
    await page.getByLabel(texts.account.lastName, { exact: true }).fill("Nguyen");
    await page.getByLabel(texts.account.firstName, { exact: true }).fill("An");
    await page.getByLabel(texts.account.email, { exact: true }).fill(makeCustomerEmail());
    await page.getByLabel(texts.account.password, { exact: true }).fill(CUSTOMER_PASSWORD);
    await checkLanguage();
    await page.getByRole("button", { name: texts.account.signUp }).click();
  });

  await test.step("order", async () => {
    await fillAddress(page, texts);
    await checkLanguage();
    await page.getByRole("button", { name: texts.checkout.placeOrder }).click();
  });

  await test.step("pay", async () => {
    await expect(page.getByText(texts.payment.demoNotice)).toBeVisible();
    await checkLanguage();
    await page.getByRole("button", { name: texts.payment.payNow }).click();
    await expect(page.getByText(texts.order.timelineTitle)).toBeVisible();
    await expect(page.getByText(texts.order.statusPendingPayment)).toBeHidden();
    await expect(page.getByText(/^250[.,]000\s₫$/).last()).toBeVisible();
    await expect(page.getByRole("link", { name: texts.cart.linkLabel(0) })).toBeVisible();
    await checkLanguage();
  });

  expect(await shopApi.readStock(newProduct.id)).toBe(3);
  const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(pageWidth, "no sideways scrolling").toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
});
