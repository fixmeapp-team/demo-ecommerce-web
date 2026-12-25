import type { Page } from "@playwright/test";
import { listSeriousProblems } from "../../support/accessibility.ts";
import { readDemoAdmin } from "../../support/admin-session.ts";
import { adminAddress } from "../../support/settings.ts";
import { CUSTOMER_PASSWORD } from "../../support/shop-api.ts";
import { expect, test } from "../../support/shop-test.ts";
import { makeTimeCode } from "../../support/time-code.ts";
import type { InterfaceTexts } from "../../../web/src/shared/language/text-en.ts";

/** Confirms the open question. The password is only wanted when the tests began a while ago. */
async function confirmChange(adminPage: Page, buttonLabel: string, doneText: string, texts: InterfaceTexts) {
  const questionDialog = adminPage.getByRole("dialog");
  const passwordInput = questionDialog.getByLabel(texts.adminUser.ownPassword);
  const doneToast = adminPage.getByText(doneText, { exact: true });
  await questionDialog.getByRole("button", { name: buttonLabel }).click();
  await expect(doneToast.or(passwordInput)).toBeVisible();
  if (await passwordInput.isVisible()) {
    await passwordInput.fill(readDemoAdmin().password);
    await passwordInput.press("Enter");
    await expect(doneToast).toBeVisible();
  }
  await adminPage.getByRole("button", { name: texts.common.close }).click();
}

test("a blocked customer is signed out, and can be let in again", async ({
  openAdmin,
  openAs,
  shopApi,
  texts,
}) => {
  const testCustomer = await shopApi.createCustomer();
  const customerPage = await openAs(testCustomer.accessToken);
  await customerPage.goto("/orders");
  await expect(customerPage.getByRole("heading", { name: texts.order.listTitle })).toBeVisible();

  const adminPage = await openAdmin();
  await adminPage.goto(`${adminAddress}/users`);
  await adminPage.getByLabel(texts.adminUser.searchLabel).fill(testCustomer.email);
  await adminPage.getByLabel(texts.adminUser.searchLabel).press("Enter");
  await adminPage.getByRole("row", { name: testCustomer.email }).getByRole("link").click();
  await adminPage.getByRole("button", { name: texts.adminUser.blockLabel, exact: true }).click();
  await adminPage.getByLabel(texts.adminUser.reason).fill("E2E");
  expect(await listSeriousProblems(adminPage), "question").toEqual([]);
  await confirmChange(adminPage, texts.adminUser.blockLabel, texts.adminUser.blockDone, texts);
  expect(await listSeriousProblems(adminPage), "blocked user").toEqual([]);

  await customerPage.reload();
  await customerPage.getByLabel(texts.account.loginName).fill(testCustomer.email);
  await customerPage.getByLabel(texts.account.password).fill(CUSTOMER_PASSWORD);
  await customerPage.getByLabel(texts.account.password).press("Enter");
  await expect(customerPage.getByRole("alert")).toBeVisible();

  await adminPage.getByRole("button", { name: texts.adminUser.unblockLabel }).click();
  await confirmChange(adminPage, texts.adminUser.unblockLabel, texts.adminUser.unblockDone, texts);
  await customerPage.getByLabel(texts.account.password).fill(CUSTOMER_PASSWORD);
  await customerPage.getByLabel(texts.account.password).press("Enter");
  await expect(customerPage.getByRole("heading", { name: texts.order.listTitle })).toBeVisible();

  await adminPage.getByRole("link", { name: texts.adminChange.whoChangedIt }).click();
  const changeItems = adminPage
    .getByRole("list", { name: texts.adminChange.listTitle })
    .getByRole("listitem");
  await expect(changeItems).toHaveCount(2);
  await expect(changeItems.nth(0)).toContainText(texts.adminChange.actions["user.unblocked"]);
  await expect(changeItems.nth(1)).toContainText(texts.adminChange.actions["user.blocked"]);
  for (const changeText of [testCustomer.email, readDemoAdmin().email, "E2E"]) {
    await expect(changeItems.nth(1)).toContainText(changeText);
  }
});

test("a new admin sets up the second step, comes back after a break, and loses the role", async ({
  openAdmin,
  page: newAdminPage,
  shopApi,
  texts,
}) => {
  const testCustomer = await shopApi.createCustomer();
  const adminPage = await openAdmin();
  await adminPage.goto(`${adminAddress}/users?q=${encodeURIComponent(testCustomer.email)}`);
  await adminPage.getByRole("row", { name: testCustomer.email }).getByRole("link").click();
  const changeRole = async () => {
    await adminPage.getByRole("checkbox", { name: texts.adminUser.roleNames.admin }).click();
    await adminPage.getByRole("button", { name: texts.adminUser.changeRoles }).click();
    await confirmChange(adminPage, texts.adminUser.changeRoles, texts.adminUser.rolesDone, texts);
  };
  const enterPassword = async () => {
    await newAdminPage.getByLabel(texts.account.loginName).fill(testCustomer.email);
    await newAdminPage.getByLabel(texts.account.password).fill(CUSTOMER_PASSWORD);
    await newAdminPage.getByLabel(texts.account.password).press("Enter");
  };
  await changeRole();
  const setupCode = await adminPage
    .getByRole("group", { name: texts.adminUser.setupCodeTitle })
    .locator("code")
    .innerText();
  expect(await listSeriousProblems(adminPage)).toEqual([]);

  await newAdminPage.clock.install();
  await newAdminPage.goto(adminAddress);
  await enterPassword();
  // Somebody who only knows the password gets no further.
  await newAdminPage.getByLabel(texts.adminSession.setupCode).fill("aaaa-bbbb-cccc-dddd");
  await newAdminPage.getByRole("button", { name: texts.adminSession.showQrCode }).click();
  await expect(newAdminPage.getByLabel(texts.adminSession.setupCode)).toHaveAttribute("aria-invalid", "true");
  await newAdminPage.getByLabel(texts.adminSession.setupCode).fill(setupCode);
  await newAdminPage.getByRole("button", { name: texts.adminSession.showQrCode }).click();
  const secretText = await newAdminPage.locator("code").first().innerText();
  await newAdminPage
    .getByLabel(texts.adminSession.timeCode)
    .fill(makeTimeCode(secretText.replaceAll(/\s/g, "")));
  await newAdminPage.getByRole("button", { name: texts.adminSession.finishSetup }).click();
  const recoveryCode = await newAdminPage
    .getByText(/^[a-z0-9]{4}(-[a-z0-9]{4})+$/)
    .first()
    .innerText();
  await newAdminPage.getByLabel(texts.adminSession.codesSaved).check();
  await newAdminPage.getByRole("button", { name: texts.adminSession.openAdmin }).click();
  await expect(newAdminPage.getByRole("heading", { name: texts.admin.dashboardTitle })).toBeVisible();

  // After 31 minutes the page asks for the sign-in, and is still there behind it.
  await newAdminPage.getByRole("link", { name: texts.adminUser.listTitle }).first().click();
  await expect(newAdminPage.getByRole("table")).toBeVisible();
  await newAdminPage.clock.fastForward("31:00");
  await expect(newAdminPage.getByText(texts.adminSession.sessionEnded)).toBeVisible();
  await enterPassword();
  await newAdminPage.getByRole("button", { name: texts.adminSession.useRecoveryCode }).click();
  await newAdminPage.getByLabel(texts.adminSession.recoveryCode).fill(recoveryCode);
  await newAdminPage.getByLabel(texts.adminSession.recoveryCode).press("Enter");
  await expect(newAdminPage.getByLabel(texts.account.password)).toBeHidden();
  expect(new URL(newAdminPage.url()).pathname).toBe("/users");

  // Without the role, the next click asks for a sign-in, which is refused.
  await changeRole();
  await newAdminPage.getByRole("link", { name: texts.adminCatalog.productsTitle }).first().click();
  await enterPassword();
  await expect(newAdminPage.getByRole("alert")).toBeVisible();
  await expect(newAdminPage.getByRole("table")).toBeHidden();
});
