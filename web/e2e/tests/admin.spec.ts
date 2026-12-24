import { makeUniqueCode } from "../support/shop-api.ts";
import { expect, test } from "../support/shop-test.ts";

test("the shop follows when an admin creates, changes and hides a product", async ({
  openAs,
  page: shopPage,
  shopApi,
  texts,
}) => {
  const productName = `Hàng mới ${makeUniqueCode()}`;
  const adminPage = await openAs(shopApi.adminToken);
  const pressSave = async () => {
    await adminPage.getByRole("button", { name: texts.form.save }).click();
    await expect(adminPage.getByText(texts.adminCatalog.saved, { exact: true })).toBeVisible();
    await adminPage.getByRole("button", { name: texts.common.close }).click();
  };

  await adminPage.goto("/admin/products");
  await adminPage.getByRole("link", { name: texts.adminCatalog.newProduct }).click();
  await adminPage
    .getByLabel(`${texts.adminCatalog.name} (${texts.adminCatalog.inVietnamese})`)
    .fill(productName);
  await adminPage.getByLabel(texts.adminCatalog.sku, { exact: true }).fill(`E2E-${makeUniqueCode()}`);
  await adminPage.getByLabel(texts.adminCatalog.category, { exact: true }).selectOption({ index: 1 });
  await adminPage.getByLabel(texts.adminCatalog.price, { exact: true }).fill("75.000");
  await adminPage.getByLabel(texts.adminCatalog.stock, { exact: true }).fill("4");
  await pressSave();
  await expect(adminPage.getByRole("heading", { name: productName })).toBeVisible();
  const productId = new URL(adminPage.url()).pathname.split("/").at(-1) ?? "";
  shopApi.forgetLater(productId);

  await shopPage.goto(`/products?q=${encodeURIComponent(productName)}`);
  await shopPage.getByRole("link", { name: productName }).click();
  await expect(shopPage.getByText(/75[.,]000/)).toBeVisible();

  await adminPage.getByLabel(texts.adminCatalog.price, { exact: true }).fill("60000");
  await pressSave();
  await shopPage.reload();
  await expect(shopPage.getByText(/60[.,]000/)).toBeVisible();

  await adminPage.getByLabel(texts.adminCatalog.activeLabel).uncheck();
  await pressSave();
  await shopPage.reload();
  await expect(shopPage.getByRole("heading", { name: productName })).toBeHidden();
  await expect(shopPage.getByRole("link", { name: texts.common.backHome })).toBeVisible();
});

test("only admins get into the admin area", async ({ openAs, page: visitorPage, shopApi, texts }) => {
  await visitorPage.goto("/admin/orders");
  await expect(visitorPage).toHaveURL("/sign-in?return_to=%2Fadmin%2Forders");
  const { accessToken } = await shopApi.createCustomer();
  const customerPage = await openAs(accessToken);
  await customerPage.goto("/admin/orders");
  await expect(customerPage.getByRole("heading", { name: texts.account.noAccessTitle })).toBeVisible();
  await expect(customerPage.getByRole("table")).toBeHidden();
});
