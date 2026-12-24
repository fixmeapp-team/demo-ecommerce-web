import { useEffect, useSyncExternalStore } from "react";
import type { LocalizedText } from "@/shared/api/contract-models";
import { chosenLanguage, getLanguageCode, type LanguageCode } from "./language-code";
import { englishTexts, type InterfaceTexts } from "./text-en";
import { vietnameseTexts } from "./text-vi";

export const interfaceTextMap: Record<LanguageCode, InterfaceTexts> = {
  vi: vietnameseTexts,
  en: englishTexts,
};

/** Text written by admins: `vi` always exists, the other languages may be missing. */
export function translateText(localizedText: LocalizedText, languageCode: LanguageCode): string {
  return localizedText[languageCode] ?? localizedText.vi;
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
