import type { Market } from "@/shared/api/contract-models";

/** Amounts in an address are in the currency of its market. */
export const PRICE_PARAMETERS = ["min_price", "max_price"] as const;

/** The market of `/vn/products`. `undefined` for an address without one, such as `/products`. */
export function findAddressMarket(marketItems: Market[], fullPath: string): Market | undefined {
  const firstPart = fullPath.split("/")[1];
  return marketItems.find((market) => market.code === firstPart);
}

/** `/vn/products?q=loa` for the page `/products?q=loa` of the market `vn`. */
export function makeMarketAddress(market: Market, pagePath: string, pageQuery = ""): string {
  return `/${market.code}${pagePath.replace(/^\/(?=$|[?#])/, "")}${pageQuery}`;
}

/** The same query without prices, which mean nothing in another currency. */
export function dropPrices(pageQuery: string): string {
  const searchParams = new URLSearchParams(pageQuery);
  for (const parameterName of PRICE_PARAMETERS) searchParams.delete(parameterName);
  return searchParams.size === 0 ? "" : `?${searchParams.toString()}`;
}

const readLanguage = (languageTag: string) => languageTag.split("-")[0]?.toLowerCase();

/** The market in one of the visitor's languages. The one that delivers to most countries comes first. */
function findLanguageMarket(marketItems: Market[], languageTag: string): Market | undefined {
  const sameLanguage = marketItems.filter(
    (market) => readLanguage(market.locale) === readLanguage(languageTag),
  );
  return (
    sameLanguage.find((market) => market.locale.toLowerCase() === languageTag.toLowerCase()) ??
    sameLanguage.find((market) => market.country_code === null) ??
    sameLanguage[0]
  );
}

/**
 * The market of a visitor whose address names none: the one chosen before, then
 * the one in a language of the browser, then the one for all other countries, then
 * the default. The location is never guessed.
 */
export function chooseMarket(
  marketItems: Market[],
  chosenCode: string | null,
  browserLanguages: readonly string[],
): Market | undefined {
  return (
    marketItems.find((market) => market.code === chosenCode) ??
    browserLanguages
      .map((languageTag) => findLanguageMarket(marketItems, languageTag))
      .find((market) => market !== undefined) ??
    (browserLanguages.length > 0 ? marketItems.find((market) => market.country_code === null) : undefined) ??
    marketItems.find((market) => market.is_default)
  );
}
