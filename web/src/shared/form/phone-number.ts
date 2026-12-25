import {
  getCountries,
  getCountryCallingCode,
  isSupportedCountry,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/min";
import type { LanguageCode } from "@/shared/language/language-code";
import { findCurrentMarket } from "@/shared/market/current-market";

const DEFAULT_COUNTRY = "VN";

export type PhoneNumber = { phone: string; phone_country_code: string };

/** Where most phone numbers of the market are from: its country, or the one of its locale. */
export function getHomeCountry(): string {
  const currentMarket = findCurrentMarket();
  return currentMarket?.country_code ?? currentMarket?.locale.split("-")[1] ?? DEFAULT_COUNTRY;
}

function readCountry(countryCode: string): CountryCode {
  return isSupportedCountry(countryCode) ? countryCode : DEFAULT_COUNTRY;
}

/** Makes the full number that the API wants out of what people type: `0901 234 567` → `+84901234567`. */
export function readPhoneNumber(phoneText: string, countryCode: string): PhoneNumber | undefined {
  const chosenCountry = readCountry(countryCode);
  const parsedNumber = parsePhoneNumberFromString(phoneText, {
    defaultCountry: chosenCountry,
    extract: false,
  });
  if (!parsedNumber?.isPossible()) return undefined;
  // Countries can share a calling code, such as +1: then the chosen one counts.
  const isChosenCountry = parsedNumber.countryCallingCode === getCountryCallingCode(chosenCountry);
  return {
    phone: parsedNumber.number,
    phone_country_code: isChosenCountry ? chosenCountry : (parsedNumber.country ?? chosenCountry),
  };
}

/**
 * The number as people of its country write it, for a form field. With `homeCountry`,
 * a number from elsewhere begins with its calling code, so that it can be dialed from there.
 */
export function formatPhoneNumber(fullNumber: string | null, homeCountry?: string): string {
  if (fullNumber === null) return "";
  const parsedNumber = parsePhoneNumberFromString(fullNumber);
  if (parsedNumber === undefined) return fullNumber;
  const isForeign =
    homeCountry !== undefined &&
    (!isSupportedCountry(homeCountry) ||
      getCountryCallingCode(homeCountry) !== parsedNumber.countryCallingCode);
  return isForeign ? parsedNumber.formatInternational() : parsedNumber.formatNational();
}

export type CountryOption = {
  countryCode: string;
  countryName: string;
  /** With the calling code: `Vietnam (+84)`. */
  countryLabel: string;
};

/** Every country with its calling code, by name in the language. */
export function listCountries(languageCode: LanguageCode): CountryOption[] {
  const countryNames = new Intl.DisplayNames([languageCode], { type: "region" });
  return getCountries()
    .map((countryCode) => {
      const countryName = countryNames.of(countryCode) ?? countryCode;
      return {
        countryCode: countryCode as string,
        countryName,
        countryLabel: `${countryName} (+${getCountryCallingCode(countryCode)})`,
      };
    })
    .toSorted((firstOption, secondOption) =>
      firstOption.countryLabel.localeCompare(secondOption.countryLabel, languageCode),
    );
}
