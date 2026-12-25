import { useWatch, type UseFormReturn } from "react-hook-form";
import { getPriceLanguage } from "@/features/admin-market/market-list";
import type { Market } from "@/shared/api/contract-models";
import { CheckboxField, TextAreaField, TextField } from "@/shared/components/FormField";
import { makeTextRules } from "@/shared/form/form-rules";
import { formatAmount, formatMoney, getCurrencySymbol } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { PRODUCT_LIMITS, readPrice, type ProductValues } from "./product-form";

/** `19.99` in dollars, `1.999` in đồng: shows how prices are written there. */
const EXAMPLE_AMOUNT = 1999;

type ListingFieldsProps = {
  productForm: UseFormReturn<ProductValues>;
  market: Market;
  /** Its place in `listings`. */
  marketIndex: number;
};

/** Name, description, price and visibility in one market, in its language and currency. */
export function ListingFields({ productForm, market, marketIndex }: ListingFieldsProps) {
  const { texts } = useLanguage();
  const { register, control, formState } = productForm;
  const fieldErrors = formState.errors.listings?.[marketIndex];
  const partName = `listings.${marketIndex}` as const;
  const priceText = useWatch({ control, name: `${partName}.price` });
  const typedPrice = readPrice(priceText, market);
  const priceLanguage = getPriceLanguage(market);
  const exampleText = formatAmount(EXAMPLE_AMOUNT, market.currency, priceLanguage);
  return (
    <>
      <TextField
        error={fieldErrors?.name?.message}
        label={texts.adminCatalog.name}
        lang={market.locale}
        {...register(`${partName}.name`, makeTextRules(texts, PRODUCT_LIMITS.textLength))}
      />
      <TextAreaField
        error={fieldErrors?.description?.message}
        isOptional
        label={texts.adminCatalog.description}
        lang={market.locale}
        {...register(
          `${partName}.description`,
          makeTextRules(texts, PRODUCT_LIMITS.textLength, { isRequired: false }),
        )}
      />
      <TextField
        className="max-w-xs"
        error={fieldErrors?.price?.message}
        // Says the amount back with its currency, so that no price is typed in the wrong one.
        hint={
          typedPrice === undefined
            ? texts.adminCatalog.priceExample(exampleText)
            : texts.adminCatalog.priceShown(formatMoney(typedPrice, market.currency, priceLanguage))
        }
        inputMode="decimal"
        label={texts.adminCatalog.priceIn(market.currency, getCurrencySymbol(market.currency))}
        {...register(`${partName}.price`, {
          validate: (newText) =>
            readPrice(newText, market) !== undefined || texts.adminCatalog.wrongPrice(exampleText),
        })}
      />
      <CheckboxField
        hint={texts.adminCatalog.activeHint}
        label={texts.adminCatalog.activeLabel}
        {...register(`${partName}.is_active`)}
      />
    </>
  );
}
