import type { InterfaceTexts } from "@/shared/language/text-en";
import { getCurrentMarket, listOpenMarkets } from "@/shared/market/current-market";

/** Which fields an address has in one country, and what they are called there. */
export type CountryAddress = {
  regionField: "required" | "optional" | "none";
  getRegionLabel: (texts: InterfaceTexts) => string;
  postalField: "required" | "optional" | "none";
  getPostalLabel: (texts: InterfaceTexts) => string;
  postalPattern?: RegExp;
};

/** For countries whose addresses we do not know: nothing is asked for that might not exist there. */
const ANY_COUNTRY: CountryAddress = {
  regionField: "optional",
  getRegionLabel: (texts) => texts.checkout.regionName,
  postalField: "optional",
  getPostalLabel: (texts) => texts.checkout.postalCode,
};

const withPostalCode = (postalPattern: RegExp, changedPart: Partial<CountryAddress> = {}) => ({
  ...ANY_COUNTRY,
  regionField: "none" as const,
  postalField: "required" as const,
  postalPattern,
  ...changedPart,
});

/**
 * What must be filled in is the same as in the contract, "ShippingAddress". The API
 * checks it again: this only saves the customer a round trip.
 */
const COUNTRY_ADDRESS_MAP: Partial<Record<string, CountryAddress>> = {
  VN: { ...ANY_COUNTRY, regionField: "none", postalField: "none" },
  AU: withPostalCode(/^\d{4}$/, {
    regionField: "required",
    getRegionLabel: (texts) => texts.checkout.stateName,
    getPostalLabel: (texts) => texts.checkout.postcode,
  }),
  CA: withPostalCode(/^[A-Z]\d[A-Z] ?\d[A-Z]\d$/i, {
    regionField: "required",
    getRegionLabel: (texts) => texts.checkout.provinceName,
  }),
  DE: withPostalCode(/^\d{5}$/),
  FR: withPostalCode(/^\d{5}$/),
  GB: withPostalCode(/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i, {
    getPostalLabel: (texts) => texts.checkout.postcode,
  }),
  JP: withPostalCode(/^\d{3}-?\d{4}$/, {
    regionField: "required",
    getRegionLabel: (texts) => texts.checkout.prefectureName,
  }),
  KR: withPostalCode(/^\d{5}$/, {
    regionField: "optional",
    getRegionLabel: (texts) => texts.checkout.provinceName,
  }),
  NL: withPostalCode(/^\d{4} ?[A-Z]{2}$/i),
  SG: withPostalCode(/^\d{6}$/),
  US: withPostalCode(/^\d{5}(-\d{4})?$/, {
    regionField: "required",
    getRegionLabel: (texts) => texts.checkout.stateName,
    getPostalLabel: (texts) => texts.checkout.zipCode,
  }),
};

export function getCountryAddress(countryCode: string): CountryAddress {
  return COUNTRY_ADDRESS_MAP[countryCode] ?? ANY_COUNTRY;
}

/** Places with phone numbers of their own that are no countries in ISO 3166-1, so the API does not know them. */
const UNKNOWN_CODES = ["AC", "TA", "XK"];

/** Whether the current market delivers there: to its own country only, or to all that have no market. */
export function canDeliverTo(countryCode: string): boolean {
  const { country_code: onlyCountry } = getCurrentMarket();
  if (onlyCountry !== null) return countryCode === onlyCountry;
  return (
    !UNKNOWN_CODES.includes(countryCode) &&
    listOpenMarkets().every((market) => market.country_code !== countryCode)
  );
}
