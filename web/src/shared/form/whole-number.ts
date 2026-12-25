/** What a number in the database can be, such as `position` in the contract. */
export const LARGEST_NUMBER = 2_147_483_647;

/**
 * Reads a whole number as people type it: `1500000`, `1.500.000`, `1,500,000` or
 * `1 500 000`. Anything else, such as `1.5` or `-1`, is refused and not guessed.
 */
export function readWholeNumber(numberText: string, largestNumber: number): number | undefined {
  const trimmedText = numberText.trim();
  if (!/^\d+$/.test(trimmedText) && !/^\d{1,3}([.,\s]\d{3})+$/.test(trimmedText)) return undefined;
  const wholeNumber = Number(trimmedText.replaceAll(/\D/g, ""));
  return wholeNumber <= largestNumber ? wholeNumber : undefined;
}
