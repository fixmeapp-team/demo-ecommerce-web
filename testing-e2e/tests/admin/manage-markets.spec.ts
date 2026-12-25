import { callApi, makeUniqueCode, type Category } from "../../support/shop-api.ts";
import { makeAdminHeaders } from "../../support/admin-session.ts";
import { confirmAction } from "../../support/page-steps.ts";
import { adminAddress, siteAddress } from "../../support/settings.ts";
import { expect, test } from "../../support/shop-test.ts";

const callAdminApi = (httpMethod: string, apiPath: string, requestBody?: object) =>
  callApi(httpMethod, apiPath, {
    extraHeaders: makeAdminHeaders(process.env.E2E_ADMIN_COOKIE ?? ""),
    ...(requestBody === undefined ? {} : { requestBody }),
  });

// One after the other: both change the same markets.
test.describe.configure({ mode: "default" });

let categoryId = "";

/** Every other test needs the shop as it was, also when this one fails. */
test.afterEach(async () => {
  await callAdminApi("PATCH", "/v1/admin/markets/vn", { is_active: true, is_default: true });
  await callAdminApi("PATCH", "/v1/admin/markets/intl", { is_active: true });
  if (categoryId !== "") await callAdminApi("DELETE", `/v1/admin/categories/${categoryId}`);
  categoryId = "";
});

test("the default market needs a name in every category", async ({ openAdmin, texts }) => {
  const categorySlug = `e2e-${makeUniqueCode()}`;
  const newCategory = await callAdminApi("POST", "/v1/admin/categories", {
    slug: categorySlug,
    name: { vi: "Hàng thử" },
  });
  ({ id: categoryId } = newCategory as Category);

  const adminPage = await openAdmin();
  await adminPage.goto(`${adminAddress}/markets`);
  await confirmAction(adminPage, texts.adminMarket.makeDefault("International"));
  await expect(adminPage.getByText(texts.adminMarket.namesMissing)).toBeVisible();
  await adminPage.getByRole("link", { name: texts.adminMarket.showThem }).click();
  await expect(adminPage.getByRole("row").filter({ hasText: categorySlug })).toBeVisible();

  await callAdminApi("PATCH", `/v1/admin/categories/${categoryId}`, { name: { en: "Test items" } });
  await adminPage.goto(`${adminAddress}/markets`);
  await confirmAction(adminPage, texts.adminMarket.makeDefault("International"));
  await expect(adminPage.getByText(texts.adminMarket.defaultDone("International"))).toBeVisible();

  await adminPage.goto(`${adminAddress}/changes?type=market`);
  await expect(adminPage.getByRole("listitem").first()).toContainText(
    texts.adminChange.actions["market.updated"],
  );
});

test("a closed market is explained, and comes back as it was", async ({ page, openAdmin, texts }) => {
  await page.goto(`${siteAddress}/intl/products`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const adminPage = await openAdmin();
  await adminPage.goto(`${adminAddress}/markets`);
  await confirmAction(adminPage, texts.adminMarket.close("International"));
  await expect(adminPage.getByText(texts.adminMarket.closeDone("International"))).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: texts.page.closedTitle })).toBeVisible();
  await page.getByRole("link", { name: texts.page.openShop("Việt Nam") }).click();
  await expect(page).toHaveURL(`${siteAddress}/vn/products`);

  await confirmAction(adminPage, texts.adminMarket.open("International"));
  await expect(adminPage.getByText(texts.adminMarket.openDone("International"))).toBeVisible();
  await page.goto(`${siteAddress}/intl/products`);
  await expect(page).toHaveURL(`${siteAddress}/intl/products`);
  await expect(page.getByRole("link", { name: /\$\d/ }).first()).toBeVisible();
});
