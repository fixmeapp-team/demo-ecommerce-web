import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { TextField } from "@/shared/components/FormField";
import { makeTextRules } from "@/shared/form/form-rules";
import { LANGUAGE_CODES, type LanguageCode } from "@/shared/language/language-code";
import { useDefaultLanguage, useLanguage } from "@/shared/language/use-language";
import type { CategoryValues } from "./category-form";
import type { TextPair } from "./changed-fields";
import { PRODUCT_LIMITS } from "./product-form";

type NamePairFieldsProps = {
  /** A saved name can be changed, but the contract has no way to remove it. */
  savedPair: TextPair;
  register: UseFormRegister<CategoryValues>;
  pairErrors: FieldErrors<TextPair> | undefined;
};

/** A name in both languages. The shop's default language comes first, and is the one that is always needed. */
export function NamePairFields({ savedPair, register, pairErrors }: NamePairFieldsProps) {
  const { texts } = useLanguage();
  const defaultCode = useDefaultLanguage();
  const shownCodes = [defaultCode, ...LANGUAGE_CODES.filter((languageCode) => languageCode !== defaultCode)];

  const checkText = (languageCode: LanguageCode, nameText: string) => {
    if (nameText.trim() !== "") return true;
    if (languageCode === defaultCode) return texts.form.required;
    return savedPair[languageCode] === "" || texts.adminCatalog.cannotRemoveText;
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {shownCodes.map((languageCode) => (
        <TextField
          key={languageCode}
          error={pairErrors?.[languageCode]?.message}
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
