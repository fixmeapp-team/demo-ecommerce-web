import { englishTexts } from "../../../web/src/shared/language/text-en.ts";
import { vietnameseTexts } from "../../../web/src/shared/language/text-vi.ts";
import { confirmAction, fillAddress, fillWorldAddress } from "../../support/page-steps.ts";
import { adminAddress } from "../../support/settings.ts";
import { expect, test } from "../../support/shop-test.ts";

test("a declined payment can be tried again, and is taken once", async ({ openAs, shopApi, texts }) => {
  const newProduct = await shopApi.createProduct(5);
  const testCustomer = await shopApi.createCustomer();
  const { id: orderId } = await shopApi.placeOrder(testCustomer, newProduct.id);
  const page = await openAs(testCustomer.accessToken);
  await page.goto(`/orders/${orderId}/pay`);
  await page.getByLabel(texts.payment.declineLabel).check();
  await page.getByRole("button", { name: texts.payment.payNow }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByLabel(texts.payment.declineLabel).uncheck();
  await page.getByRole("button", { name: texts.payment.payNow }).click();
  await expect(page).toHaveURL(`/vn/orders/${orderId}`);
  const customerOrders = await shopApi.listOrders(testCustomer);
  expect(customerOrders.map((customerOrder) => customerOrder.status)).toEqual(["paid"]);
});

test("canceling a paid order puts the products back into stock", async ({ openAs, shopApi, texts }) => {
  const newProduct = await shopApi.createProduct(5);
  const testCustomer = await shopApi.createCustomer();
  const { code: orderCode } = await shopApi.placePaidOrder(testCustomer, newProduct.id, 2);
  expect(await shopApi.readStock(newProduct.id)).toBe(3);
  const page = await openAs(testCustomer.accessToken);
  await page.goto("/orders");
  await page.getByRole("link", { name: orderCode }).click();
  await confirmAction(page, texts.order.cancelLabel);
  await expect(page.getByText(texts.order.canceledPaid)).toBeVisible();
  expect(await shopApi.readStock(newProduct.id)).toBe(5);
});

test("an admin ships and delivers, and the customer sees it", async ({
  openAdmin,
  openAs,
  shopApi,
  texts,
}) => {
  const newProduct = await shopApi.createProduct(5);
  const testCustomer = await shopApi.createCustomer();
  const { id: orderId, code: orderCode } = await shopApi.placePaidOrder(testCustomer, newProduct.id);
  const customerPage = await openAs(testCustomer.accessToken);
  await customerPage.goto(`/orders/${orderId}`);
  await expect(customerPage.getByText(texts.order.stepOpen)).toHaveCount(2);

  const adminPage = await openAdmin();
  await adminPage.goto(`${adminAddress}/orders`);
  await adminPage.getByLabel(texts.adminOrder.searchLabel).fill(testCustomer.email);
  await adminPage.getByRole("button", { name: texts.adminCatalog.search, exact: true }).click();
  await adminPage.getByRole("link", { name: orderCode }).click();
  await confirmAction(adminPage, texts.adminOrder.shipLabel);
  await expect(adminPage.getByText(texts.adminOrder.shipDone, { exact: true })).toBeVisible();
  await customerPage.reload();
  await expect(customerPage.getByText(texts.order.statusShipped, { exact: true })).toBeVisible();

  await confirmAction(adminPage, texts.adminOrder.deliverLabel);
  await expect(adminPage.getByText(texts.adminOrder.deliverDone, { exact: true })).toBeVisible();
  await customerPage.reload();
  await expect(customerPage.getByText(texts.order.stepOpen)).toHaveCount(0);
  await expect(customerPage.getByText(texts.order.statusDelivered, { exact: true }).first()).toBeVisible();
});

test("customers in two markets want the last one, and one gets it", async ({ openAs, shopApi }) => {
  const newProduct = await shopApi.createProduct(1);
  const buyerItems = await Promise.all(
    [
      { marketCode: "vn", marketTexts: vietnameseTexts, fillForm: fillAddress },
      { marketCode: "intl", marketTexts: englishTexts, fillForm: fillWorldAddress },
    ].map(async ({ marketCode, marketTexts, fillForm }) => {
      const testCustomer = await shopApi.createCustomer();
      await shopApi.fillCart(testCustomer, newProduct.id, 1, marketCode);
      const page = await openAs(testCustomer.accessToken);
      await page.goto(`/${marketCode}/checkout`);
      await fillForm(page, marketTexts);
      return { page, marketTexts, testCustomer };
    }),
  );
  await Promise.all(
    buyerItems.map(({ page, marketTexts }) =>
      page.getByRole("button", { name: marketTexts.checkout.placeOrder }).click(),
    ),
  );
  await Promise.all(buyerItems.map(({ page }) => page.waitForURL(/\/(cart|orders\/[^/]+\/pay)$/)));
  const lateBuyer = buyerItems.find(({ page }) => page.url().endsWith("/cart"));
  if (lateBuyer === undefined) throw new Error("Nobody was sent back to the cart");
  await expect(lateBuyer.page.getByText(lateBuyer.marketTexts.cart.unavailable)).toBeVisible();
  const placedOrders = await Promise.all(
    buyerItems.map(({ testCustomer }) => shopApi.listOrders(testCustomer)),
  );
  expect(placedOrders.flat()).toHaveLength(1);
  expect(await shopApi.readStock(newProduct.id)).toBe(0);
});
