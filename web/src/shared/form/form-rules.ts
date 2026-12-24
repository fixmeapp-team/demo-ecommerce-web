import type { InterfaceTexts } from "@/shared/language/text-en";

/** For required text: spaces alone are not enough, because the API trims them. */
export function checkRequired(fieldText: string, texts: InterfaceTexts): string | true {
  return fieldText.trim() !== "" || texts.form.required;
}

/** Rules for a text field of React Hook Form. */
export function makeTextRules(texts: InterfaceTexts, maxLength: number, { isRequired = true } = {}) {
  return {
    maxLength: { value: maxLength, message: texts.form.tooLong(maxLength) },
    ...(isRequired ? { validate: (fieldText: string) => checkRequired(fieldText, texts) } : {}),
  };
}

/** An empty optional field is sent as `null`, which also clears a saved value. */
export function emptyToNull(fieldText: string): string | null {
  const trimmedText = fieldText.trim();
  return trimmedText === "" ? null : trimmedText;
}
