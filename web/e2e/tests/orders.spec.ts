import { confirmAction, fillAddress } from "../support/page-steps.ts";
import { adminAddress } from "../support/settings.ts";
import { expect, test } from "../support/shop-test.ts";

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

test("two customers want the last one, and one gets it", async ({ openAs, shopApi, texts }) => {
  const newProduct = await shopApi.createProduct(1);
  const testCustomers = await Promise.all([shopApi.createCustomer(), shopApi.createCustomer()]);
  const checkoutPages = await Promise.all(
    testCustomers.map(async (testCustomer) => {
      await shopApi.fillCart(testCustomer, newProduct.id);
      const page = await openAs(testCustomer.accessToken);
      await page.goto("/checkout");
      await fillAddress(page, texts);
      return page;
    }),
  );
  await Promise.all(
    checkoutPages.map((page) => page.getByRole("button", { name: texts.checkout.placeOrder }).click()),
  );
  await Promise.all(checkoutPages.map((page) => page.waitForURL(/\/(cart|orders\/[^/]+\/pay)$/)));
  const pagePaths = checkoutPages.map((page) => new URL(page.url()).pathname);
  const latePage = checkoutPages[pagePaths.indexOf("/vn/cart")];
  if (latePage === undefined) throw new Error("Nobody was sent back to the cart");
  await expect(latePage.getByText(texts.cart.unavailable)).toBeVisible();
  const placedOrders = await Promise.all(
    testCustomers.map((testCustomer) => shopApi.listOrders(testCustomer)),
  );
  expect(placedOrders.flat()).toHaveLength(1);
  expect(await shopApi.readStock(newProduct.id)).toBe(0);
});
