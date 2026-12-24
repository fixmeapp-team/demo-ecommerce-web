import type { LanguageCode } from "@/shared/language/language-code";

const LOCALE_MAP: Record<LanguageCode, string> = { vi: "vi-VN", en: "en-GB" };
const NON_BREAKING_SPACE = "\u00a0";

export function formatNumber(plainNumber: number, languageCode: LanguageCode): string {
  return new Intl.NumberFormat(LOCALE_MAP[languageCode]).format(plainNumber);
}

/** An amount in whole đồng, such as `1.990.000 ₫`. */
export function formatMoney(dongAmount: number, languageCode: LanguageCode): string {
  return `${formatNumber(dongAmount, languageCode)}${NON_BREAKING_SPACE}₫`;
}

/**
 * Date and time in the browser's time zone, such as `10:04, 24 tháng 12, 2026`. Joined
 * here, because the browser's own Vietnamese text begins with "lúc", which fits no sentence.
 */
export function formatDateTime(utcTimestamp: string, languageCode: LanguageCode): string {
  const timeStamp = Date.parse(utcTimestamp);
  const dateText = new Intl.DateTimeFormat(LOCALE_MAP[languageCode], { dateStyle: "long" }).format(timeStamp);
  const timeText = formatTime(timeStamp, languageCode);
  return languageCode === "vi" ? `${timeText}, ${dateText}` : `${dateText}, ${timeText}`;
}

/** The time of day in the browser's time zone, such as `14:05`. */
export function formatTime(timeStamp: number, languageCode: LanguageCode): string {
  return new Intl.DateTimeFormat(LOCALE_MAP[languageCode], { timeStyle: "short" }).format(timeStamp);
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
