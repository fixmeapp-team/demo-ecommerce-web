import type { User } from "@/shared/api/contract-models";
import { emptyToNull } from "@/shared/form/form-rules";
import { formatPhoneNumber, getHomeCountry, readPhoneNumber } from "@/shared/form/phone-number";

/** The fields that signing up and the profile share, named as in the contract. */
export type PersonValues = {
  username: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  phone: string;
  phone_country_code: string;
};

export const PERSON_FIELDS = [
  "username",
  "first_name",
  "middle_name",
  "last_name",
  "phone",
  "phone_country_code",
] as const satisfies (keyof PersonValues)[];

export function makePersonValues(savedUser?: User): PersonValues {
  return {
    username: savedUser?.username ?? "",
    first_name: savedUser?.first_name ?? "",
    middle_name: savedUser?.middle_name ?? "",
    last_name: savedUser?.last_name ?? "",
    phone: formatPhoneNumber(savedUser?.phone ?? null),
    phone_country_code: savedUser?.phone_country_code ?? getHomeCountry(),
  };
}

/** What to send. Without a number there is no country either: the API wants both or none. */
export function makePersonBody(personValues: PersonValues) {
  const phoneNumber = readPhoneNumber(personValues.phone, personValues.phone_country_code);
  return {
    username: emptyToNull(personValues.username),
    first_name: personValues.first_name.trim(),
    middle_name: emptyToNull(personValues.middle_name),
    last_name: personValues.last_name.trim(),
    phone: phoneNumber?.phone ?? null,
    phone_country_code: phoneNumber?.phone_country_code ?? null,
  };
}
