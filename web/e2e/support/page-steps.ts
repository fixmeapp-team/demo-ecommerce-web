import type { Page } from "@playwright/test";
import type { InterfaceTexts } from "../../src/shared/language/text-en.ts";

/** Presses a button that asks first, and says yes. */
export async function confirmAction(page: Page, actionLabel: string) {
  await page.getByRole("button", { name: actionLabel, exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: actionLabel, exact: true }).click();
}

export async function fillAddress(page: Page, texts: InterfaceTexts) {
  await page.getByLabel(texts.checkout.recipientName).fill("An Nguyen");
  await page.getByLabel(texts.form.phoneNumber, { exact: true }).fill("0901 234 567");
  await page.getByLabel(texts.checkout.streetLine).fill("12 Ly Tu Trong");
  await page.getByLabel(texts.checkout.cityName).fill("Hue");
}
