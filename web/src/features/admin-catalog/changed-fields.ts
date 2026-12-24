import type { LocalizedText, LocalizedTextInput } from "@/shared/api/contract-models";

/** A text in both languages, as a form has it. Empty when it is missing. */
export type TextPair = { vi: string; en: string };

export function makeTextPair(savedText: LocalizedText | null | undefined): TextPair {
  return { vi: savedText?.vi ?? "", en: savedText?.en ?? "" };
}

/** The languages that are filled in and differ from what is saved. `undefined` when there are none. */
export function pickChangedTexts(textPair: TextPair, savedPair: TextPair): LocalizedTextInput | undefined {
  const [vietnameseText, englishText] = [textPair.vi.trim(), textPair.en.trim()];
  const changedTexts: LocalizedTextInput = {
    ...(vietnameseText !== "" && vietnameseText !== savedPair.vi ? { vi: vietnameseText } : {}),
    ...(englishText !== "" && englishText !== savedPair.en ? { en: englishText } : {}),
  };
  return Object.keys(changedTexts).length === 0 ? undefined : changedTexts;
}

/**
 * Only the fields that differ from what was loaded. Other fields are not sent:
 * another admin, or a sale, may have changed them since.
 */
export function pickChangedFields<FieldMap extends object>(
  newFields: FieldMap,
  savedFields: FieldMap,
): Partial<FieldMap> {
  const changedEntries = Object.entries(newFields).filter(
    ([fieldName, fieldValue]) => fieldValue !== savedFields[fieldName as keyof FieldMap],
  );
  return Object.fromEntries(changedEntries) as Partial<FieldMap>;
}
