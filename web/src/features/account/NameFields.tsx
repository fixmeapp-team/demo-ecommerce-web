import type { ComponentProps } from "react";
import { TextField } from "@/shared/components/FormField";
import { useLanguage } from "@/shared/language/use-language";

type NameFieldName = "first_name" | "middle_name" | "last_name";

type NameFieldsProps = Record<
  NameFieldName,
  { inputProps: ComponentProps<"input">; error: string | undefined }
>;

/** The three parts of a name, in the order in which the language writes them. */
export function NameFields(nameProps: NameFieldsProps) {
  const { texts, languageCode } = useLanguage();
  const fieldOrder: NameFieldName[] =
    languageCode === "vi"
      ? ["last_name", "middle_name", "first_name"]
      : ["first_name", "middle_name", "last_name"];
  const fieldTextMap = {
    first_name: { label: texts.account.firstName, autoComplete: "given-name" },
    middle_name: { label: texts.account.middleName, autoComplete: "additional-name", isOptional: true },
    last_name: { label: texts.account.lastName, autoComplete: "family-name" },
  };
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {fieldOrder.map((fieldName) => (
        <TextField
          key={fieldName}
          error={nameProps[fieldName].error}
          {...fieldTextMap[fieldName]}
          {...nameProps[fieldName].inputProps}
        />
      ))}
    </div>
  );
}
