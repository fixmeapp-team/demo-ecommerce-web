import { makeUniqueCode } from "../../support/shop-api.ts";
import { adminAddress } from "../../support/settings.ts";
import { expect, test } from "../../support/shop-test.ts";

test("the shops follow when an admin creates, changes and hides a product", async ({
  openAdmin,
  page: shopPage,
  shopApi,
  texts,
}) => {
  const productName = `Hàng mới ${makeUniqueCode()}`;
  const worldName = `New goods ${makeUniqueCode()}`;
  const [vietnamTitle, worldTitle] = ["Việt Nam", "International"];
  const adminPage = await openAdmin();
  const findPart = (partTitle: string) => adminPage.getByRole("region", { name: partTitle });
  const savePart = async (partTitle: string) => {
    await adminPage.getByRole("button", { name: texts.adminCatalog.savePart(partTitle) }).click();
    const savedToast = adminPage.getByText(texts.adminCatalog.savedPart(partTitle));
    await expect(savedToast).toBeVisible();
    // Older messages may still be there.
    await adminPage.getByRole("button", { name: texts.common.close }).last().click();
    await expect(savedToast).toBeHidden();
  };
  const vietnamPrice = texts.adminCatalog.priceIn("VND", "₫");
  const worldPrice = texts.adminCatalog.priceIn("USD", "$");

  await adminPage.goto(`${adminAddress}/products`);
  await adminPage.getByRole("link", { name: texts.adminCatalog.newProduct }).click();
  await adminPage.getByLabel(texts.adminCatalog.sku, { exact: true }).fill(`E2E-${makeUniqueCode()}`);
  await adminPage.getByLabel(texts.adminCatalog.category, { exact: true }).selectOption({ index: 1 });
  await adminPage.getByLabel(texts.adminCatalog.stock, { exact: true }).fill("4");
  await adminPage.getByLabel(texts.adminCatalog.sellIn(vietnamTitle)).check();
  await adminPage.getByLabel(texts.adminCatalog.name, { exact: true }).fill(productName);
  await adminPage.getByLabel(vietnamPrice).fill("75.000");
  await adminPage.getByRole("button", { name: texts.adminCatalog.createProduct }).click();
  await expect(adminPage.getByRole("heading", { name: productName })).toBeVisible();
  const productId = new URL(adminPage.url()).pathname.split("/").at(-1) ?? "";
  shopApi.forgetLater(productId);

  await shopPage.goto(`/vn/products?q=${encodeURIComponent(productName)}`);
  await shopPage.getByRole("link", { name: productName }).click();
  await expect(shopPage.getByText("75.000 ₫")).toBeVisible();

  // Abroad only now, and without a change in Vietnam.
  const worldPart = findPart(worldTitle);
  await worldPart.getByRole("button", { name: texts.adminCatalog.sellIn(worldTitle) }).click();
  await worldPart.getByLabel(texts.adminCatalog.name, { exact: true }).fill(worldName);
  await worldPart.getByLabel(worldPrice).fill("19.99");
  await savePart(worldTitle);
  await shopPage.goto(`/intl/products/${productId}`);
  await expect(shopPage.getByRole("heading", { name: worldName })).toBeVisible();
  await expect(shopPage.getByText("$19.99")).toBeVisible();

  await adminPage.getByLabel(vietnamPrice).fill("60000");
  await savePart(vietnamTitle);
  await shopPage.goto(`/vn/products/${productId}`);
  await expect(shopPage.getByText("60.000 ₫")).toBeVisible();

  await findPart(vietnamTitle).getByLabel(texts.adminCatalog.activeLabel).uncheck();
  await savePart(vietnamTitle);
  await shopPage.reload();
  await expect(shopPage.getByRole("heading", { name: productName })).toBeHidden();
  // It is still sold abroad, and the page says so.
  await expect(shopPage.locator(`a[href="/intl/products/${productId}"]`)).toBeVisible();
});
