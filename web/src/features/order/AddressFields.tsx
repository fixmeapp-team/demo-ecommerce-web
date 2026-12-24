import { useMemo } from "react";
import type { UseFormReturn } from "react-hook-form";
import { SelectField, TextField } from "@/shared/components/FormField";
import { checkRequired, makeTextRules } from "@/shared/form/form-rules";
import { listCountries } from "@/shared/form/phone-number";
import { useLanguage } from "@/shared/language/use-language";
import { getCurrentMarket } from "@/shared/market/current-market";
import { MAX_LENGTH_MAP, type CheckoutValues } from "./checkout-form";
import { canDeliverTo, getCountryAddress } from "./country-address";

type AddressFieldsProps = { checkoutForm: UseFormReturn<CheckoutValues> };

/** Where a market delivers to more than one country, that comes first: the other fields depend on it. */
export function CountryField({ checkoutForm }: AddressFieldsProps) {
  const { texts, languageCode } = useLanguage();
  const { register, formState, getValues, setValue } = checkoutForm;
  const countryOptions = useMemo(
    () => listCountries(languageCode).filter(({ countryCode }) => canDeliverTo(countryCode)),
    [languageCode],
  );
  if (getCurrentMarket().country_code !== null) return null;
  return (
    <SelectField
      autoComplete="country"
      error={formState.errors.shipping_address?.country_code?.message}
      label={texts.checkout.countryName}
      {...register("shipping_address.country_code", {
        validate: (countryCode) => checkRequired(countryCode, texts),
        deps: ["shipping_address.region", "shipping_address.postal_code"],
        onChange: () => {
          const newCountry = getValues("shipping_address.country_code");
          // A number that is there already is from the country it was typed for.
          if (newCountry !== "" && getValues("shipping_address.phone").trim() === "") {
            setValue("phone_country_code", newCountry);
          }
        },
      })}
    >
      <option value="">{texts.checkout.chooseCountry}</option>
      {countryOptions.map(({ countryCode, countryName }) => (
        <option key={countryCode} value={countryCode}>
          {countryName}
        </option>
      ))}
    </SelectField>
  );
}

/** Street, city and what else an address has in the chosen country. */
export function AddressFields({ checkoutForm }: AddressFieldsProps) {
  const { texts } = useLanguage();
  const { register, formState, watch } = checkoutForm;
  const addressErrors = formState.errors.shipping_address;
  const countryCode = watch("shipping_address.country_code");
  const { regionField, getRegionLabel, postalField, getPostalLabel } = getCountryAddress(countryCode);
  const isVietnam = countryCode === "VN";
  return (
    <>
      <TextField
        autoComplete="address-line1"
        error={addressErrors?.address_line_1?.message}
        label={isVietnam ? texts.checkout.streetLine : texts.checkout.streetAddress}
        {...register("shipping_address.address_line_1", makeTextRules(texts, MAX_LENGTH_MAP.addressLine))}
      />
      <TextField
        autoComplete="address-line2"
        error={addressErrors?.address_line_2?.message}
        isOptional
        label={isVietnam ? texts.checkout.districtLine : texts.checkout.unitLine}
        {...register(
          "shipping_address.address_line_2",
          makeTextRules(texts, MAX_LENGTH_MAP.addressLine, { isRequired: false }),
        )}
      />
      <TextField
        autoComplete={isVietnam ? "address-level1" : "address-level2"}
        error={addressErrors?.city?.message}
        label={isVietnam ? texts.checkout.cityOrProvince : texts.checkout.cityName}
        {...register("shipping_address.city", makeTextRules(texts, MAX_LENGTH_MAP.cityName))}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {regionField !== "none" && (
          <TextField
            autoComplete="address-level1"
            error={addressErrors?.region?.message}
            isOptional={regionField === "optional"}
            label={getRegionLabel(texts)}
            {...register("shipping_address.region", {
              ...makeTextRules(texts, MAX_LENGTH_MAP.cityName, { isRequired: false }),
              validate: (regionText, { shipping_address: { country_code: chosenCountry } }) =>
                getCountryAddress(chosenCountry).regionField !== "required" ||
                checkRequired(regionText, texts),
            })}
          />
        )}
        {postalField !== "none" && (
          <TextField
            autoComplete="postal-code"
            error={addressErrors?.postal_code?.message}
            isOptional={postalField === "optional"}
            label={getPostalLabel(texts)}
            {...register("shipping_address.postal_code", {
              ...makeTextRules(texts, MAX_LENGTH_MAP.postalCode, { isRequired: false }),
              validate: (postalText, { shipping_address: { country_code: chosenCountry } }) => {
                const { postalField: chosenField, postalPattern } = getCountryAddress(chosenCountry);
                if (chosenField !== "required") return true;
                if (postalText.trim() === "") return texts.form.required;
                return !postalPattern || postalPattern.test(postalText.trim()) || texts.checkout.wrongPostal;
              },
            })}
          />
        )}
      </div>
    </>
  );
}
