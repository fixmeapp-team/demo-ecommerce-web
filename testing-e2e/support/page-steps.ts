import type { Page } from "@playwright/test";
import type { InterfaceTexts } from "../../web/src/shared/language/text-en.ts";

/** Presses a button that asks first, and says yes. */
export async function confirmAction(page: Page, actionLabel: string) {
  await page.getByRole("button", { name: actionLabel, exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: actionLabel, exact: true }).click();
}

export async function fillAddress(page: Page, texts: InterfaceTexts) {
  await page.getByLabel(texts.checkout.recipientName).fill("An Nguyen");
  await page.getByLabel(texts.form.phoneNumber, { exact: true }).fill("0901 234 567");
  await page.getByLabel(texts.checkout.streetLine).fill("12 Ly Tu Trong");
  await page.getByLabel(texts.checkout.cityOrProvince).fill("Hue");
}

/** In the market International. */
export async function fillWorldAddress(page: Page, texts: InterfaceTexts) {
  await page.getByLabel(texts.checkout.countryName, { exact: true }).selectOption("US");
  await page.getByLabel(texts.checkout.recipientName).fill("An Nguyen");
  await page.getByLabel(texts.form.phoneNumber, { exact: true }).fill("(212) 555-0123");
  await page.getByLabel(texts.checkout.streetAddress).fill("350 Fifth Avenue");
  await page.getByLabel(texts.checkout.cityName, { exact: true }).fill("New York");
  await page.getByLabel(texts.checkout.stateName).fill("NY");
  await page.getByLabel(texts.checkout.zipCode).fill("10118");
}
