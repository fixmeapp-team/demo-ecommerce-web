import type { FieldErrors, FieldValues, Path, UseFormRegister } from "react-hook-form";
import { TextAreaField, TextField } from "@/shared/components/FormField";
import { makeTextRules } from "@/shared/form/form-rules";
import { LANGUAGE_CODES, type LanguageCode } from "@/shared/language/language-code";
import { useDefaultLanguage, useLanguage } from "@/shared/language/use-language";
import type { TextPair } from "./changed-fields";

type TextPairFieldsProps<FormValues extends FieldValues> = {
  fieldName: "name" | "description";
  label: string;
  maxLength: number;
  isLong?: boolean;
  /** A saved text can be changed, but the contract has no way to remove it. */
  savedPair: TextPair;
  register: UseFormRegister<FormValues>;
  pairErrors: FieldErrors<TextPair> | undefined;
};

/** A text in both languages. The shop's default language comes first, and is the one that is always needed. */
export function TextPairFields<FormValues extends FieldValues>(fieldsProps: TextPairFieldsProps<FormValues>) {
  const { fieldName, label, maxLength, isLong = false, savedPair, register, pairErrors } = fieldsProps;
  const { texts } = useLanguage();
  const defaultCode = useDefaultLanguage();
  const shownCodes = [defaultCode, ...LANGUAGE_CODES.filter((languageCode) => languageCode !== defaultCode)];
  const TextComponent = isLong ? TextAreaField : TextField;
  const isEmpty = (fieldText: unknown) => String(fieldText).trim() === "";

  const checkText = (languageCode: LanguageCode, fieldText: unknown, formValues: FormValues) => {
    if (!isEmpty(fieldText)) return true;
    if (languageCode === defaultCode && fieldName === "name") return texts.form.required;
    if (savedPair[languageCode] !== "") return texts.adminCatalog.cannotRemoveText;
    const typedPair = (formValues as unknown as Record<string, TextPair>)[fieldName];
    const hasOther = LANGUAGE_CODES.some((otherCode) => !isEmpty(typedPair?.[otherCode] ?? ""));
    return languageCode !== defaultCode || !hasOther || texts.adminCatalog.defaultNeeded;
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {shownCodes.map((languageCode) => (
        <TextComponent
          key={languageCode}
          error={pairErrors?.[languageCode]?.message}
          isOptional={languageCode !== defaultCode || fieldName !== "name"}
          label={`${label} (${texts.adminSettings.languageNames[languageCode]})`}
          lang={languageCode}
          {...register(`${fieldName}.${languageCode}` as Path<FormValues>, {
            ...makeTextRules(texts, maxLength, { isRequired: false }),
            validate: (fieldText, formValues) => checkText(languageCode, fieldText, formValues),
          })}
        />
      ))}
    </div>
  );
}
