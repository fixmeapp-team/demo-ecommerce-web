import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { TextField } from "@/shared/components/FormField";
import { makeTextRules } from "@/shared/form/form-rules";
import { readPhoneNumber } from "@/shared/form/phone-number";
import { PhoneFields } from "@/shared/form/PhoneFields";
import { useLanguage } from "@/shared/language/use-language";
import type { PersonValues } from "./account-form";
import { checkUsername, MAX_FIELD_LENGTH } from "./account-rules";
import { NameFields } from "./NameFields";

type PersonFieldsProps = {
  register: UseFormRegister<PersonValues>;
  fieldErrors: FieldErrors<PersonValues>;
};

/** Name, username and phone, for signing up and for the profile. */
export function PersonFields({ register, fieldErrors }: PersonFieldsProps) {
  const { texts } = useLanguage();
  const requiredRules = makeTextRules(texts, MAX_FIELD_LENGTH);
  const optionalRules = makeTextRules(texts, MAX_FIELD_LENGTH, { isRequired: false });
  return (
    <>
      <NameFields
        first_name={{
          inputProps: register("first_name", requiredRules),
          error: fieldErrors.first_name?.message,
        }}
        last_name={{
          inputProps: register("last_name", requiredRules),
          error: fieldErrors.last_name?.message,
        }}
        middle_name={{
          inputProps: register("middle_name", optionalRules),
          error: fieldErrors.middle_name?.message,
        }}
      />
      <TextField
        autoCapitalize="none"
        autoComplete="off"
        error={fieldErrors.username?.message}
        hint={texts.account.usernameHint}
        isOptional
        label={texts.account.username}
        {...register("username", {
          ...optionalRules,
          validate: (username) => checkUsername(username, texts),
        })}
      />
      <PhoneFields
        countryError={fieldErrors.phone_country_code?.message}
        countryInput={register("phone_country_code")}
        isOptional
        numberError={fieldErrors.phone?.message}
        numberInput={register("phone", {
          validate: (phoneText, { phone_country_code: countryCode }) =>
            phoneText.trim() === "" ||
            readPhoneNumber(phoneText, countryCode) !== undefined ||
            texts.form.wrongPhone,
        })}
      />
    </>
  );
}
