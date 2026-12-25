import { createStoredText, type StoredText } from "@/shared/storage/stored-text";
import { getCurrentMarket } from "./current-market";

/** Texts that browsers stored before there were markets belong to Vietnam. */
const FIRST_MARKET = "vn";

/** A text that the browser keeps for each market. Returns the one of a market, or else of the current one. */
export function createMarketText(shortKey: string, storeOptions?: { isPerTab?: boolean }) {
  const storedTexts = new Map<string, StoredText>();
  return (marketCode = getCurrentMarket().code): StoredText => {
    const knownText = storedTexts.get(marketCode);
    if (knownText !== undefined) return knownText;
    const storedKey = marketCode === FIRST_MARKET ? shortKey : `${shortKey}.${marketCode}`;
    const newText = createStoredText(storedKey, storeOptions);
    storedTexts.set(marketCode, newText);
    return newText;
  };
}
