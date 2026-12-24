import { createStoredText } from "@/shared/storage/stored-text";

export const LANGUAGE_CODES = ["vi", "en"] as const;
export type LanguageCode = (typeof LANGUAGE_CODES)[number];

export const DEFAULT_LANGUAGE: LanguageCode = "vi";

/** What the user chose with the language switch. */
export const chosenLanguage = createStoredText("language");

function isLanguageCode(languageText: string | null | undefined): languageText is LanguageCode {
  return LANGUAGE_CODES.some((languageCode) => languageCode === languageText);
}

/** The chosen language, or else the first one of the browser that the shop has, or else Vietnamese. */
export function getLanguageCode(): LanguageCode {
  const chosenCode = chosenLanguage.readText();
  if (isLanguageCode(chosenCode)) return chosenCode;
  const browserCodes = navigator.languages.map((languageTag) => languageTag.split("-")[0]?.toLowerCase());
  return browserCodes.find(isLanguageCode) ?? DEFAULT_LANGUAGE;
}
