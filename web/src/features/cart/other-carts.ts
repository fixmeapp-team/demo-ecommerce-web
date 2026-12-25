import { useQueries } from "@tanstack/react-query";
import type { Market } from "@/shared/api/contract-models";
import { useAccessToken } from "@/shared/api/private-data";
import { getCurrentMarket, listOpenMarkets } from "@/shared/market/current-market";
import { makeCartQuery } from "./customer-cart";
import { readGuestCart } from "./guest-cart";

export type OtherCart = { market: Market; itemCount: number };

/** The carts of the other markets that have something in them. When one cannot be read, it is not mentioned. */
export function useOtherCarts(): OtherCart[] {
  const currentToken = useAccessToken();
  const otherMarkets = listOpenMarkets().filter((market) => market.code !== getCurrentMarket().code);
  const cartQueries = useQueries({
    queries: otherMarkets.map((market) => makeCartQuery(currentToken, market.code)),
  });
  return otherMarkets
    .map((market, marketIndex) => ({
      market,
      itemCount:
        currentToken === null
          ? readGuestCart(market.code).reduce((runningCount, { quantity }) => runningCount + quantity, 0)
          : (cartQueries[marketIndex]?.data?.item_count ?? 0),
    }))
    .filter(({ itemCount }) => itemCount > 0);
}
