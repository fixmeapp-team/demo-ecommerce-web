import { findCurrentMarket } from "@/shared/market/current-market";
import { createStoredText } from "@/shared/storage/stored-text";

export const LANGUAGE_CODES = ["vi", "en"] as const;
export type LanguageCode = (typeof LANGUAGE_CODES)[number];

const FIRST_DEFAULT: LanguageCode = "vi";

/** What the user of the admin app chose with the language switch. */
export const chosenLanguage = createStoredText("language");
/** The shop's default language as this browser last heard of it. */
export const defaultLanguage = createStoredText("default-language");

export function isLanguageCode(languageText: string | null | undefined): languageText is LanguageCode {
  return LANGUAGE_CODES.some((languageCode) => languageCode === languageText);
}

/** The chosen language, or else the first one of the browser that the shop has. */
function findOwnLanguage(): LanguageCode | undefined {
  const chosenCode = chosenLanguage.readText();
  if (isLanguageCode(chosenCode)) return chosenCode;
  return navigator.languages
    .map((languageTag) => languageTag.split("-")[0]?.toLowerCase())
    .find(isLanguageCode);
}

export const hasOwnLanguage = () => findOwnLanguage() !== undefined;

export function getDefaultLanguage(): LanguageCode {
  const defaultCode = defaultLanguage.readText();
  return isLanguageCode(defaultCode) ? defaultCode : FIRST_DEFAULT;
}

/** The language of a locale such as `en-US`. `undefined` for one without interface texts. */
export function findLanguage(localeTag: string | undefined): LanguageCode | undefined {
  const languagePart = localeTag?.split("-")[0];
  return isLanguageCode(languagePart) ? languagePart : undefined;
}

export function getLanguageCode(): LanguageCode {
  return findLanguage(findCurrentMarket()?.locale) ?? findOwnLanguage() ?? getDefaultLanguage();
}

/** Tells when either of the two may have changed. Returns the function that stops it. */
export function watchLanguage(notifyListener: () => void): () => void {
  const stopItems = [chosenLanguage.watchText(notifyListener), defaultLanguage.watchText(notifyListener)];
  return () => {
    for (const stopWatching of stopItems) stopWatching();
  };
}
