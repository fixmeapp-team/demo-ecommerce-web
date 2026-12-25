import { SelectField } from "@/shared/components/FormField";
import { isLanguageCode, LANGUAGE_CODES, type LanguageCode } from "@/shared/language/language-code";
import { useLanguage } from "@/shared/language/use-language";

type MissingNameFieldProps = {
  missingLanguage: LanguageCode | undefined;
  onLanguageChange: (newLanguage: LanguageCode | undefined) => void;
};

/** Finds names that still have to be translated. */
export function MissingNameField({ missingLanguage, onLanguageChange }: MissingNameFieldProps) {
  const { texts } = useLanguage();
  return (
    <SelectField
      className="w-44"
      label={texts.adminCatalog.missingName}
      value={missingLanguage ?? ""}
      onChange={({ target: { value: chosenValue } }) =>
        onLanguageChange(isLanguageCode(chosenValue) ? chosenValue : undefined)
      }
    >
      <option value="">{texts.adminCatalog.allStates}</option>
      {LANGUAGE_CODES.map((languageCode) => (
        <option key={languageCode} value={languageCode}>
          {texts.adminSettings.languageNames[languageCode]}
        </option>
      ))}
    </SelectField>
  );
}
