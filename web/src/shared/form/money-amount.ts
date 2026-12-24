import { getFractionDigits, getGroupSign } from "@/shared/format/format-value";
import type { LanguageCode } from "@/shared/language/language-code";
import { readWholeNumber } from "./whole-number";

/** Longer amounts are not prices, and could not be calculated with exactly. */
export const LARGEST_AMOUNT = 9_999_999_999_999;

/**
 * Reads an amount as people type it, in the smallest unit of the currency:
 * `125.000` is 125000 đồng, `1,234.5` is 123450 cents. Anything that could mean
 * something else, such as `19.999` dollars, is refused and not guessed.
 */
export function readMoneyAmount(
  amountText: string,
  currencyCode: string,
  languageCode: LanguageCode,
  largestAmount = LARGEST_AMOUNT,
): number | undefined {
  const plainText = amountText.replaceAll(/[$₫]/g, "").trim();
  const fractionDigits = getFractionDigits(currencyCode);
  if (fractionDigits === 0) return readWholeNumber(plainText, largestAmount);

  const [, wholeText = "", fractionText = ""] =
    new RegExp(`^(.+?)(?:[.,](\\d{1,${fractionDigits}}))?$`).exec(plainText) ?? [];
  // Whether 1.234 is a thousand or a fraction too long depends on the language.
  const wrongSign = getGroupSign(languageCode) === "," ? "." : ",";
  const wholeNumber = wholeText.includes(wrongSign) ? undefined : readWholeNumber(wholeText, largestAmount);
  if (wholeNumber === undefined) return undefined;
  const exactAmount = wholeNumber * 10 ** fractionDigits + Number(fractionText.padEnd(fractionDigits, "0"));
  return exactAmount <= largestAmount ? exactAmount : undefined;
}
