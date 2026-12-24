import { useMemo, type ComponentProps } from "react";
import { SelectField, TextField } from "@/shared/components/FormField";
import { useLanguage } from "@/shared/language/use-language";
import { listCountries } from "./phone-number";

type PhoneFieldsProps = {
  /** What `register` returns for the country and for the number. */
  countryInput: ComponentProps<"select">;
  numberInput: ComponentProps<"input">;
  countryError?: string | undefined;
  numberError?: string | undefined;
  isOptional?: boolean;
};

/** A phone number: the country, then the number as people there write it. Read it with `readPhoneNumber`. */
export function PhoneFields(phoneProps: PhoneFieldsProps) {
  const { countryInput, numberInput, countryError, numberError, isOptional = false } = phoneProps;
  const { texts, languageCode } = useLanguage();
  const countryOptions = useMemo(() => listCountries(languageCode), [languageCode]);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
        autoComplete="country"
        error={countryError}
        label={texts.form.phoneCountry}
        {...countryInput}
      >
        {countryOptions.map(({ countryCode, countryLabel }) => (
          <option key={countryCode} value={countryCode}>
            {countryLabel}
          </option>
        ))}
      </SelectField>
      <TextField
        autoComplete="tel"
        error={numberError}
        isOptional={isOptional}
        label={texts.form.phoneNumber}
        type="tel"
        {...numberInput}
      />
    </div>
  );
}
