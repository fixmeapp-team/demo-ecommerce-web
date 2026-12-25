import { callApi, makeUniqueCode, type Category } from "../support/shop-api.ts";
import { makeAdminHeaders } from "../support/admin-session.ts";
import { confirmAction } from "../support/page-steps.ts";
import { adminAddress } from "../support/settings.ts";
import { expect, test } from "../support/shop-test.ts";

const callAdminApi = (httpMethod: string, apiPath: string, requestBody?: object) =>
  callApi(httpMethod, apiPath, {
    extraHeaders: makeAdminHeaders(process.env.E2E_ADMIN_COOKIE ?? ""),
    ...(requestBody === undefined ? {} : { requestBody }),
  });

let categoryId = "";

/** Every other test needs the shop as it was, also when this one fails. */
test.afterEach(async () => {
  await callAdminApi("PATCH", "/v1/admin/settings", { default_language: "vi" });
  await callAdminApi("DELETE", `/v1/admin/categories/${categoryId}`);
});

test("the default language needs a name in every category", async ({ openAdmin, texts }) => {
  const categorySlug = `e2e-${makeUniqueCode()}`;
  const newCategory = await callAdminApi("POST", "/v1/admin/categories", {
    slug: categorySlug,
    name: { vi: "Hàng thử" },
  });
  ({ id: categoryId } = newCategory as Category);

  const adminPage = await openAdmin();
  await adminPage.goto(`${adminAddress}/settings`);
  await adminPage.getByLabel(texts.adminSettings.defaultLanguage).selectOption("en");
  await confirmAction(adminPage, texts.adminSettings.changeLanguage);
  await expect(adminPage.getByText(texts.adminSettings.namesMissing)).toBeVisible();
  await adminPage.getByRole("link", { name: texts.adminSettings.showThem }).click();
  await expect(adminPage.getByRole("row").filter({ hasText: categorySlug })).toBeVisible();

  await callAdminApi("PATCH", `/v1/admin/categories/${categoryId}`, { name: { en: "Test items" } });
  await adminPage.goto(`${adminAddress}/settings`);
  await adminPage.getByLabel(texts.adminSettings.defaultLanguage).selectOption("en");
  await confirmAction(adminPage, texts.adminSettings.changeLanguage);
  await expect(adminPage.getByText(texts.adminSettings.languageDone)).toBeVisible();

  await adminPage.goto(`${adminAddress}/changes?type=settings`);
  await expect(adminPage.getByRole("listitem").first()).toContainText(
    texts.adminChange.actions["settings.updated"],
  );
});
