import type { PlaceOrderRequest, User } from "@/shared/api/contract-models";
import { emptyToNull } from "@/shared/form/form-rules";
import { formatPhoneNumber, getHomeCountry, readPhoneNumber } from "@/shared/form/phone-number";
import { formatPersonName } from "@/shared/format/format-value";
import type { LanguageCode } from "@/shared/language/language-code";
import { getCurrentMarket } from "@/shared/market/current-market";
import { createMarketText } from "@/shared/market/market-text";
import { canDeliverTo, getCountryAddress } from "./country-address";

/** `ShippingAddress` and `note` in the contract. */
export const MAX_LENGTH_MAP = {
  recipientName: 100,
  addressLine: 255,
  cityName: 100,
  postalCode: 20,
  orderNote: 500,
};

/** Named as in the contract, so that the API's errors find their fields. */
export type CheckoutValues = {
  shipping_address: {
    recipient_name: string;
    phone: string;
    address_line_1: string;
    address_line_2: string;
    city: string;
    region: string;
    postal_code: string;
    country_code: string;
  };
  /** Only to read the phone number. Not sent. */
  phone_country_code: string;
  note: string;
};

export const CHECKOUT_FIELDS = [
  "shipping_address.recipient_name",
  "shipping_address.phone",
  "shipping_address.address_line_1",
  "shipping_address.address_line_2",
  "shipping_address.city",
  "shipping_address.region",
  "shipping_address.postal_code",
  "shipping_address.country_code",
  "note",
] as const;

const getStoredDraft = createMarketText("checkout-draft", { isPerTab: true });

type CheckoutDraft = { userId: string; checkoutValues: CheckoutValues };

/** What was typed, for when the customer has to go back to the cart. */
export function saveCheckoutDraft(checkoutDraft: CheckoutDraft | null) {
  getStoredDraft().writeText(checkoutDraft && JSON.stringify(checkoutDraft));
}

function readCheckoutDraft(userId: string): CheckoutValues | undefined {
  try {
    const checkoutDraft = JSON.parse(getStoredDraft().readText() ?? "null") as CheckoutDraft | null;
    return checkoutDraft?.userId === userId ? checkoutDraft.checkoutValues : undefined;
  } catch {
    return undefined;
  }
}

/** The only country of the market, or else the one of the customer's phone number. Empty when nobody can know. */
function findFirstCountry(currentUser: User): string {
  const { country_code: onlyCountry } = getCurrentMarket();
  if (onlyCountry !== null) return onlyCountry;
  const phoneCountry = currentUser.phone_country_code;
  return phoneCountry !== null && canDeliverTo(phoneCountry) ? phoneCountry : "";
}

/** The draft, or else the name and phone of the profile. */
export function makeCheckoutValues(currentUser: User, languageCode: LanguageCode): CheckoutValues {
  const countryCode = findFirstCountry(currentUser);
  const newValues: CheckoutValues = {
    shipping_address: {
      // A name in the profile may be longer than an address allows.
      recipient_name: formatPersonName(currentUser, languageCode).slice(0, MAX_LENGTH_MAP.recipientName),
      phone: formatPhoneNumber(currentUser.phone),
      address_line_1: "",
      address_line_2: "",
      city: "",
      region: "",
      postal_code: "",
      country_code: countryCode,
    },
    phone_country_code: currentUser.phone_country_code ?? (countryCode || getHomeCountry()),
    note: "",
  };
  const savedDraft = readCheckoutDraft(currentUser.id);
  if (savedDraft === undefined) return newValues;
  // A draft from an older version of the app may not have every field.
  const shippingAddress = { ...newValues.shipping_address, ...savedDraft.shipping_address };
  return { ...newValues, ...savedDraft, shipping_address: shippingAddress };
}

export function makeOrderBody(checkoutValues: CheckoutValues): PlaceOrderRequest {
  const {
    shipping_address: typedAddress,
    phone_country_code: phoneCountry,
    note: orderNote,
  } = checkoutValues;
  const { country_code: countryCode } = typedAddress;
  // What was typed for another country stays in the form, but is not part of this address.
  const { regionField, postalField } = getCountryAddress(countryCode);
  return {
    shipping_address: {
      recipient_name: typedAddress.recipient_name.trim(),
      phone: readPhoneNumber(typedAddress.phone, phoneCountry)?.phone ?? typedAddress.phone,
      address_line_1: typedAddress.address_line_1.trim(),
      address_line_2: emptyToNull(typedAddress.address_line_2),
      city: typedAddress.city.trim(),
      region: regionField === "none" ? null : emptyToNull(typedAddress.region),
      postal_code: postalField === "none" ? null : emptyToNull(typedAddress.postal_code.toUpperCase()),
      country_code: countryCode,
    },
    note: emptyToNull(orderNote),
  };
}
