import type { LanguageCode } from "@/shared/language/language-code";
import { readMoneyAmount } from "./money-amount";

it.each<[string, string, LanguageCode, number | undefined]>([
  ["19.99", "USD", "en", 1999],
  ["19.9", "USD", "en", 1990],
  ["20", "USD", "en", 2000],
  ["$1,234.5", "USD", "en", 123_450],
  ["0", "USD", "en", 0],
  ["0.07", "USD", "en", 7],
  ["19.999", "USD", "en", undefined],
  ["1.234,50", "USD", "en", undefined],
  ["1,23,4", "USD", "en", undefined],
  ["1.234,50", "USD", "vi", 123_450],
  ["19,99", "USD", "vi", 1999],
  ["19.99", "USD", "vi", 1999],
  ["-1", "USD", "en", undefined],
  [".", "USD", "en", undefined],
  ["", "USD", "en", undefined],
  ["99999999999.99", "USD", "en", 9_999_999_999_999],
  ["100000000000", "USD", "en", undefined],
  ["125.000 ₫", "VND", "vi", 125_000],
  ["1,500,000", "VND", "en", 1_500_000],
  ["1500000", "VND", "vi", 1_500_000],
  ["12.5", "VND", "vi", undefined],
  ["12a", "VND", "vi", undefined],
])("reads %j %s in %s as %j", (amountText, currencyCode, languageCode, expectedAmount) => {
  expect(readMoneyAmount(amountText, currencyCode, languageCode)).toBe(expectedAmount);
});
