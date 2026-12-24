import type { InterfaceTexts } from "@/shared/language/text-en";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;
const USERNAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Names, usernames and emails. */
export const MAX_FIELD_LENGTH = 255;

/** The rules of the contract that can be checked before sending. `true` when the value is fine. */
export function checkPassword(password: string, texts: InterfaceTexts): string | true {
  if (Array.from(password).length < MIN_PASSWORD_LENGTH) return texts.account.passwordTooShort;
  // Bytes, not letters: accented letters take 2 or 3.
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return texts.account.passwordTooLong;
  return true;
}

export function checkUsername(username: string, texts: InterfaceTexts): string | true {
  const trimmedName = username.trim();
  return trimmedName === "" || USERNAME_PATTERN.test(trimmedName) || texts.account.wrongUsername;
}

export function checkEmail(emailText: string, texts: InterfaceTexts): string | true {
  return EMAIL_PATTERN.test(emailText.trim()) || texts.account.wrongEmail;
}
