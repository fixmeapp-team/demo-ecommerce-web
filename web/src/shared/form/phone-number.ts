import {
  getCountries,
  getCountryCallingCode,
  isSupportedCountry,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/min";
import type { LanguageCode } from "@/shared/language/language-code";

export const DEFAULT_COUNTRY = "VN";

export type PhoneNumber = { phone: string; phone_country_code: string };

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

/** The number as people of its country write it, for a form field. */
export function formatPhoneNumber(fullNumber: string | null): string {
  if (fullNumber === null) return "";
  return parsePhoneNumberFromString(fullNumber)?.formatNational() ?? fullNumber;
}

export type CountryOption = { countryCode: string; countryLabel: string };

/** Every country with its calling code, by name in the language. */
export function listCountries(languageCode: LanguageCode): CountryOption[] {
  const countryNames = new Intl.DisplayNames([languageCode], { type: "region" });
  return getCountries()
    .map((countryCode) => ({
      countryCode: countryCode as string,
      countryLabel: `${countryNames.of(countryCode) ?? countryCode} (+${getCountryCallingCode(countryCode)})`,
    }))
    .toSorted((firstOption, secondOption) =>
      firstOption.countryLabel.localeCompare(secondOption.countryLabel, languageCode),
    );
}
