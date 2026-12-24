import { readAnswer, shopApi } from "@/shared/api/api-client";
import { ApiProblem } from "@/shared/api/api-problem";
import { ClosedMarketError } from "./closed-market";
import { chosenMarket, setCurrentMarket } from "./current-market";
import { chooseMarket, dropPrices, findAddressMarket, makeMarketAddress } from "./market-address";

/** Addresses without a market are from the time when all prices were in đồng. */
const OLD_CURRENCY = "VND";

/**
 * Finds the market of the address. An address without one gets the visitor's, so
 * that old links still work. Returns what every address of the market begins with.
 *
 * `hasPage` says whether the shop has a page at an address, without a market.
 */
export async function prepareMarket(hasPage: (pagePath: string) => boolean): Promise<string> {
  const { items: marketItems } = await readAnswer(shopApi.GET("/v1/markets"));
  const { pathname: fullPath, search: pageQuery, hash: pageAnchor } = window.location;
  const addressMarket = findAddressMarket(marketItems, fullPath);
  const shownMarket =
    addressMarket ?? chooseMarket(marketItems, chosenMarket.readText(), navigator.languages);
  if (shownMarket === undefined) {
    throw new ApiProblem({ statusCode: 200, problemCode: "unexpected_answer" });
  }
  if (addressMarket === undefined) {
    // `/xx/products` is a page of a market that is not open. `/products` is one without a market.
    const pagePath = fullPath.replace(/^\/[^/]+/, "") || "/";
    if (!hasPage(fullPath) && hasPage(pagePath)) {
      throw new ClosedMarketError(marketItems, pagePath + dropPrices(pageQuery) + pageAnchor);
    }
    const keptQuery = shownMarket.currency === OLD_CURRENCY ? pageQuery : dropPrices(pageQuery);
    window.history.replaceState(null, "", makeMarketAddress(shownMarket, fullPath, keptQuery) + pageAnchor);
  }
  setCurrentMarket(shownMarket, marketItems);
  return makeMarketAddress(shownMarket, "/");
}
