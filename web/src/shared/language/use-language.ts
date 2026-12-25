import { useEffect, useSyncExternalStore } from "react";
import type { LocalizedText } from "@/shared/api/contract-models";
import { DEFAULT_LANGUAGE, chosenLanguage, getLanguageCode, type LanguageCode } from "./language-code";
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
    localizedText[DEFAULT_LANGUAGE] ??
    Object.values(localizedText).find((anyText) => anyText !== undefined) ??
    ""
  );
}

/** The current language, the interface texts in it, and `translate` for texts from the API. */
export function useLanguage() {
  const languageCode = useSyncExternalStore(chosenLanguage.watchText, getLanguageCode);
  return {
    languageCode,
    texts: interfaceTextMap[languageCode],
    translate: (localizedText: LocalizedText) => translateText(localizedText, languageCode),
  };
}

/** Tells the browser and screen readers which language the page is in. */
export function useDocumentLanguage() {
  const { languageCode } = useLanguage();
  useEffect(() => {
    document.documentElement.lang = languageCode;
  }, [languageCode]);
}
