import type { FieldErrors, FieldValues, Path, UseFormRegister } from "react-hook-form";
import { TextAreaField, TextField } from "@/shared/components/FormField";
import { makeTextRules } from "@/shared/form/form-rules";
import { useLanguage } from "@/shared/language/use-language";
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

/** A text in Vietnamese and English. Vietnamese is the one that is always needed. */
export function TextPairFields<FormValues extends FieldValues>(fieldsProps: TextPairFieldsProps<FormValues>) {
  const { fieldName, label, maxLength, isLong = false, savedPair, register, pairErrors } = fieldsProps;
  const { texts } = useLanguage();
  const isNeeded = fieldName === "name";
  const vietnameseName = `${fieldName}.vi` as Path<FormValues>;
  const englishName = `${fieldName}.en` as Path<FormValues>;
  const lengthRule = makeTextRules(texts, maxLength, { isRequired: false });
  const isEmpty = (fieldText: unknown) => String(fieldText).trim() === "";

  const vietnameseProps = {
    ...register(vietnameseName, {
      ...lengthRule,
      validate: (fieldText, formValues) => {
        if (!isEmpty(fieldText)) return true;
        if (isNeeded) return texts.form.required;
        if (savedPair.vi !== "") return texts.adminCatalog.cannotRemoveText;
        const englishText = (formValues as unknown as Record<string, TextPair>)[fieldName]?.en ?? "";
        return isEmpty(englishText) || texts.adminCatalog.vietnameseNeeded;
      },
    }),
    label: `${label} (${texts.adminCatalog.inVietnamese})`,
    error: pairErrors?.vi?.message,
    isOptional: !isNeeded,
    lang: "vi",
  };
  const englishProps = {
    ...register(englishName, {
      ...lengthRule,
      validate: (fieldText) =>
        !isEmpty(fieldText) || savedPair.en === "" || texts.adminCatalog.cannotRemoveText,
    }),
    label: `${label} (${texts.adminCatalog.inEnglish})`,
    error: pairErrors?.en?.message,
    isOptional: true,
    lang: "en",
  };
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {isLong ? <TextAreaField {...vietnameseProps} /> : <TextField {...vietnameseProps} />}
      {isLong ? <TextAreaField {...englishProps} /> : <TextField {...englishProps} />}
    </div>
  );
}
