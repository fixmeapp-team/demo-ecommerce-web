import { chosenLanguage, LANGUAGE_CODES } from "@/shared/language/language-code";
import { useLanguage } from "@/shared/language/use-language";

const LANGUAGE_NAME_MAP = { vi: "Tiếng Việt", en: "English" };

export function LanguageSwitch() {
  const { languageCode, texts } = useLanguage();
  return (
    <select
      aria-label={texts.common.language}
      className="min-h-11 rounded-control border border-line-strong bg-surface px-2"
      value={languageCode}
      onChange={(changeEvent) => chosenLanguage.writeText(changeEvent.target.value)}
    >
      {LANGUAGE_CODES.map((optionCode) => (
        <option key={optionCode} title={LANGUAGE_NAME_MAP[optionCode]} lang={optionCode} value={optionCode}>
          {optionCode.toUpperCase()}
        </option>
      ))}
    </select>
  );
}
