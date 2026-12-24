import { useWatch, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { useMarketList } from "@/features/admin-market/market-list";
import { TextField } from "@/shared/components/FormField";
import { makeTextRules } from "@/shared/form/form-rules";
import { findLanguage, LANGUAGE_CODES, type LanguageCode } from "@/shared/language/language-code";
import { useDefaultLanguage, useLanguage } from "@/shared/language/use-language";
import type { CategoryValues } from "./category-form";
import type { TextPair } from "./changed-fields";
import { PRODUCT_LIMITS } from "./product-form";

type NamePairFieldsProps = {
  /** A saved name can be changed, but the contract has no way to remove it. */
  savedPair: TextPair;
  register: UseFormRegister<CategoryValues>;
  control: Control<CategoryValues>;
  pairErrors: FieldErrors<TextPair> | undefined;
};

/** A name for each language of the markets. The shop's default language comes first, and is the one that is always needed. */
export function NamePairFields({ savedPair, register, control, pairErrors }: NamePairFieldsProps) {
  const { texts } = useLanguage();
  const { data: marketItems = [] } = useMarketList();
  const typedPair = useWatch({ control, name: "name" });
  const defaultCode = useDefaultLanguage();
  const shownCodes = [defaultCode, ...LANGUAGE_CODES.filter((languageCode) => languageCode !== defaultCode)];

  const checkText = (languageCode: LanguageCode, nameText: string) => {
    if (nameText.trim() !== "") return true;
    if (languageCode === defaultCode) return texts.form.required;
    return savedPair[languageCode] === "" || texts.adminCatalog.cannotRemoveText;
  };

  /** A market shows only categories with a name in its language. */
  const makeHint = (languageCode: LanguageCode) => {
    const marketNames = marketItems
      .filter((market) => findLanguage(market.locale) === languageCode)
      .map((market) => market.name)
      .join(", ");
    if (marketNames === "") return undefined;
    return typedPair[languageCode].trim() === ""
      ? texts.adminCatalog.notShownIn(marketNames)
      : texts.adminCatalog.shownIn(marketNames);
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {shownCodes.map((languageCode) => (
        <TextField
          key={languageCode}
          error={pairErrors?.[languageCode]?.message}
          hint={makeHint(languageCode)}
          isOptional={languageCode !== defaultCode}
          label={`${texts.adminCatalog.name} (${texts.adminSettings.languageNames[languageCode]})`}
          lang={languageCode}
          {...register(`name.${languageCode}`, {
            ...makeTextRules(texts, PRODUCT_LIMITS.textLength, { isRequired: false }),
            validate: (nameText: string) => checkText(languageCode, nameText),
          })}
        />
      ))}
    </div>
  );
}
