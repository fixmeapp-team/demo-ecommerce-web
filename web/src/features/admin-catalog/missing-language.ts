import { isLanguageCode, type LanguageCode } from "@/shared/language/language-code";

/** `missing=en` in the address of the category list. */
export function readMissingLanguage(searchParams: URLSearchParams): LanguageCode | undefined {
  const missingText = searchParams.get("missing");
  return isLanguageCode(missingText) ? missingText : undefined;
}
