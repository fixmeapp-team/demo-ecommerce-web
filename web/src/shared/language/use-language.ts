import { useEffect, useSyncExternalStore } from "react";
import type { LocalizedText } from "@/shared/api/contract-models";
import { getDefaultLanguage, getLanguageCode, watchLanguage, type LanguageCode } from "./language-code";
import { englishTexts, type InterfaceTexts } from "./text-en";
import { vietnameseTexts } from "./text-vi";

export const interfaceTextMap: Record<LanguageCode, InterfaceTexts> = {
  vi: vietnameseTexts,
  en: englishTexts,
};

/** Text written by admins. It may be missing in a language, but always exists in one. */
export function translateText(localizedText: LocalizedText, languageCode: LanguageCode): string {
  return (
    localizedText[languageCode] ??
    localizedText[getDefaultLanguage()] ??
    Object.values(localizedText).find((anyText) => anyText !== undefined) ??
    ""
  );
}

/** The current language, the interface texts in it, and `translate` for texts from the API. */
export function useLanguage() {
  const languageCode = useSyncExternalStore(watchLanguage, getLanguageCode);
  return {
    languageCode,
    texts: interfaceTextMap[languageCode],
    translate: (localizedText: LocalizedText) => translateText(localizedText, languageCode),
  };
}

/** The language of the default market, which the name of every category must have. */
export function useDefaultLanguage(): LanguageCode {
  return useSyncExternalStore(watchLanguage, getDefaultLanguage);
}

/** Tells the browser and screen readers which language the page is in. */
export function useDocumentLanguage() {
  const { languageCode } = useLanguage();
  useEffect(() => {
    document.documentElement.lang = languageCode;
  }, [languageCode]);
}
