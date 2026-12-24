import { callApi, type AdminProduct } from "../support/shop-api.ts";
import { makeAdminHeaders } from "../support/admin-session.ts";
import { confirmAction } from "../support/page-steps.ts";
import { adminAddress, siteAddress } from "../support/settings.ts";
import { expect, test } from "../support/shop-test.ts";
import { englishTexts } from "../../src/shared/language/text-en.ts";
import { vietnameseTexts } from "../../src/shared/language/text-vi.ts";

const callAdminApi = (httpMethod: string, apiPath: string, requestBody?: object) =>
  callApi(httpMethod, apiPath, {
    extraHeaders: makeAdminHeaders(process.env.E2E_ADMIN_COOKIE ?? ""),
    ...(requestBody === undefined ? {} : { requestBody }),
  });

let hiddenIds: string[] = [];

/** Every other test needs the shop as it was, also when this one fails. */
test.afterEach(async () => {
  await callAdminApi("PATCH", "/v1/admin/settings", { default_language: "vi" });
  for (const productId of hiddenIds)
    await callAdminApi("PATCH", `/v1/admin/products/${productId}`, { is_active: true });
});

test("the shop follows the default language", async ({ browser, openAdmin, texts }) => {
  const missingPath = "/v1/admin/products?filter[missing_language]=en&filter[is_active]=true&limit=100";
  const { items: missingItems } = (await callAdminApi("GET", missingPath)) as { items: AdminProduct[] };
  expect(missingItems.length).toBeGreaterThan(0);

  const frenchContext = await browser.newContext({ locale: "fr-FR" });
  const frenchPage = await frenchContext.newPage();
  await frenchPage.goto(siteAddress);
  await expect(
    frenchPage.getByRole("heading", { name: vietnameseTexts.catalog.newestProducts }),
  ).toBeVisible();

  const adminPage = await openAdmin();
  await adminPage.goto(`${adminAddress}/settings`);
  await adminPage.getByLabel(texts.adminSettings.defaultLanguage).selectOption("en");
  await confirmAction(adminPage, texts.adminSettings.changeLanguage);
  await expect(adminPage.getByText(texts.adminSettings.namesMissing)).toBeVisible();
  await adminPage.getByRole("link", { name: texts.adminSettings.showThem }).click();
  await expect(adminPage.getByRole("row")).toHaveCount(missingItems.length + 1);

  // Hidden products do not stop it.
  hiddenIds = missingItems.map((missingProduct) => missingProduct.id);
  for (const productId of hiddenIds)
    await callAdminApi("PATCH", `/v1/admin/products/${productId}`, { is_active: false });
  await adminPage.goto(`${adminAddress}/settings`);
  await adminPage.getByLabel(texts.adminSettings.defaultLanguage).selectOption("en");
  await confirmAction(adminPage, texts.adminSettings.changeLanguage);
  await expect(adminPage.getByText(texts.adminSettings.languageDone)).toBeVisible();

  await frenchPage.reload();
  await expect(frenchPage.getByRole("heading", { name: englishTexts.catalog.newestProducts })).toBeVisible();
  await adminPage.goto(`${adminAddress}/changes?type=settings`);
  await expect(adminPage.getByRole("listitem").first()).toContainText(
    texts.adminChange.actions["settings.updated"],
  );
  await frenchContext.close();
});
