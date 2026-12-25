import { findCurrentMarket } from "@/shared/market/current-market";
import type { LanguageCode } from "@/shared/language/language-code";

const LOCALE_MAP: Record<LanguageCode, string> = { vi: "vi-VN", en: "en-US" };

/** The market's own locale where it is in this language. The admin app has no market. */
function findLocale(languageCode: LanguageCode): string {
  const marketLocale = findCurrentMarket()?.locale;
  return marketLocale?.split("-")[0] === languageCode ? marketLocale : LOCALE_MAP[languageCode];
}

export function formatNumber(plainNumber: number, languageCode: LanguageCode): string {
  return new Intl.NumberFormat(findLocale(languageCode)).format(plainNumber);
}

/** `,` in `1,000`. */
export function getGroupSign(languageCode: LanguageCode): string {
  const numberParts = new Intl.NumberFormat(findLocale(languageCode)).formatToParts(10_000);
  return numberParts.find(({ type: partType }) => partType === "group")?.value ?? "";
}

function makeMoneyFormat(currencyCode: string, languageCode: LanguageCode) {
  return new Intl.NumberFormat(findLocale(languageCode), {
    style: "currency",
    currency: currencyCode,
    currencyDisplay: "narrowSymbol",
  });
}

/** How many decimals a currency has: 0 for đồng, 2 for dollars. */
export function getFractionDigits(currencyCode: string): number {
  return makeMoneyFormat(currencyCode, "en").resolvedOptions().maximumFractionDigits ?? 0;
}

/** `₫` or `$`. */
export function getCurrencySymbol(currencyCode: string): string {
  const moneyParts = makeMoneyFormat(currencyCode, "en").formatToParts(0);
  return moneyParts.find(({ type: partType }) => partType === "currency")?.value ?? currencyCode;
}

/** An amount in the smallest unit of its currency, as the API has it: `125.000 ₫` or `$19.99`. */
export function formatMoney(exactAmount: number, currencyCode: string, languageCode: LanguageCode): string {
  const wholeAmount = exactAmount / 10 ** getFractionDigits(currencyCode);
  return makeMoneyFormat(currencyCode, languageCode).format(wholeAmount);
}

/** The same without the symbol, for a field: `125.000` or `19.99`. */
export function formatAmount(exactAmount: number, currencyCode: string, languageCode: LanguageCode): string {
  const fractionDigits = getFractionDigits(currencyCode);
  return new Intl.NumberFormat(findLocale(languageCode), {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(exactAmount / 10 ** fractionDigits);
}

/**
 * Date and time in the browser's time zone, such as `10:04, 24 tháng 12, 2026`. Joined
 * here, because the browser's own Vietnamese text begins with "lúc", which fits no sentence.
 */
export function formatDateTime(utcTimestamp: string, languageCode: LanguageCode): string {
  const timeStamp = Date.parse(utcTimestamp);
  const dateText = new Intl.DateTimeFormat(findLocale(languageCode), { dateStyle: "long" }).format(timeStamp);
  const timeText = formatTime(timeStamp, languageCode);
  return languageCode === "vi" ? `${timeText}, ${dateText}` : `${dateText}, ${timeText}`;
}

/** The time of day in the browser's time zone, such as `14:05`. */
export function formatTime(timeStamp: number, languageCode: LanguageCode): string {
  return new Intl.DateTimeFormat(findLocale(languageCode), { timeStyle: "short" }).format(timeStamp);
}

export type PersonName = { first_name: string; middle_name: string | null; last_name: string };

/** Vietnamese writes the last name first, English the first name. */
export function formatPersonName(personName: PersonName, languageCode: LanguageCode): string {
  const { first_name: firstName, middle_name: middleName, last_name: lastName } = personName;
  const nameParts =
    languageCode === "vi" ? [lastName, middleName, firstName] : [firstName, middleName, lastName];
  return nameParts.filter(Boolean).join(" ");
}

/** The name of a country, such as `Hoa Kỳ` for `US`. */
export function formatCountry(countryCode: string, languageCode: LanguageCode): string {
  return new Intl.DisplayNames([languageCode], { type: "region" }).of(countryCode) ?? countryCode;
}
