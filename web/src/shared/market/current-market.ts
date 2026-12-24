import type { Market } from "@/shared/api/contract-models";
import { createStoredText } from "@/shared/storage/stored-text";

/** What the visitor chose with the market switch. */
export const chosenMarket = createStoredText("market");

let currentMarket: Market | undefined;
let openMarkets: Market[] = [];

/**
 * Called once, before the first page is shown. The shop never changes it afterwards:
 * another market is another page load, so nothing of the old one can stay on the page.
 */
export function setCurrentMarket(newMarket: Market | undefined, marketItems: Market[] = []) {
  currentMarket = newMarket;
  openMarkets = marketItems;
}

/** `undefined` in the admin app, which belongs to no market. */
export const findCurrentMarket = (): Market | undefined => currentMarket;

/** For the pages of the shop, which always have a market. */
export function getCurrentMarket(): Market {
  if (currentMarket === undefined) throw new Error("Only the shop has a current market");
  return currentMarket;
}

/** Every open market, in the order of the API. */
export const listOpenMarkets = (): Market[] => openMarkets;
