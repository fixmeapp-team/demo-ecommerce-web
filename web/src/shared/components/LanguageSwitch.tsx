import { chosenLanguage, LANGUAGE_CODES } from "@/shared/language/language-code";
import { useLanguage } from "@/shared/language/use-language";

const LANGUAGE_NAME_MAP = { vi: "Tiếng Việt", en: "English" };

export function LanguageSwitch() {
  const { languageCode, texts } = useLanguage();
  return (
    <select
      aria-label={texts.common.language}
      className="rounded border px-2 py-1"
      value={languageCode}
      onChange={(changeEvent) => chosenLanguage.writeText(changeEvent.target.value)}
    >
      {LANGUAGE_CODES.map((optionCode) => (
        <option key={optionCode} lang={optionCode} value={optionCode}>
          {LANGUAGE_NAME_MAP[optionCode]}
        </option>
      ))}
    </select>
  );
}
