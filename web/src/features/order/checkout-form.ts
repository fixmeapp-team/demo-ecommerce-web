import type { PlaceOrderRequest, User } from "@/shared/api/contract-models";
import { emptyToNull } from "@/shared/form/form-rules";
import { DEFAULT_COUNTRY, formatPhoneNumber, readPhoneNumber } from "@/shared/form/phone-number";
import { formatPersonName } from "@/shared/format/format-value";
import type { LanguageCode } from "@/shared/language/language-code";
import { createStoredText } from "@/shared/storage/stored-text";

/** `ShippingAddress` and `note` in the contract. */
export const MAX_LENGTH_MAP = { recipientName: 100, addressLine: 255, cityName: 100, orderNote: 500 };

/** Named as in the contract, so that the API's errors find their fields. */
export type CheckoutValues = {
  shipping_address: {
    recipient_name: string;
    phone: string;
    address_line_1: string;
    address_line_2: string;
    city: string;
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
  "note",
] as const;

const storedDraft = createStoredText("checkout-draft", { isPerTab: true });

type CheckoutDraft = { userId: string; checkoutValues: CheckoutValues };

/** What was typed, for when the customer has to go back to the cart. */
export function saveCheckoutDraft(checkoutDraft: CheckoutDraft | null) {
  storedDraft.writeText(checkoutDraft && JSON.stringify(checkoutDraft));
}

function readCheckoutDraft(userId: string): CheckoutValues | undefined {
  try {
    const checkoutDraft = JSON.parse(storedDraft.readText() ?? "null") as CheckoutDraft | null;
    return checkoutDraft?.userId === userId ? checkoutDraft.checkoutValues : undefined;
  } catch {
    return undefined;
  }
}

/** The draft, or else the name and phone of the profile. */
export function makeCheckoutValues(currentUser: User, languageCode: LanguageCode): CheckoutValues {
  return (
    readCheckoutDraft(currentUser.id) ?? {
      shipping_address: {
        // A name in the profile may be longer than an address allows.
        recipient_name: formatPersonName(currentUser, languageCode).slice(0, MAX_LENGTH_MAP.recipientName),
        phone: formatPhoneNumber(currentUser.phone),
        address_line_1: "",
        address_line_2: "",
        city: "",
      },
      phone_country_code: currentUser.phone_country_code ?? DEFAULT_COUNTRY,
      note: "",
    }
  );
}

export function makeOrderBody(checkoutValues: CheckoutValues): PlaceOrderRequest {
  const { shipping_address: typedAddress, phone_country_code: countryCode, note: orderNote } = checkoutValues;
  return {
    shipping_address: {
      recipient_name: typedAddress.recipient_name.trim(),
      phone: readPhoneNumber(typedAddress.phone, countryCode)?.phone ?? typedAddress.phone,
      address_line_1: typedAddress.address_line_1.trim(),
      address_line_2: emptyToNull(typedAddress.address_line_2),
      city: typedAddress.city.trim(),
      country_code: DEFAULT_COUNTRY,
    },
    note: emptyToNull(orderNote),
  };
}
