import { useQuery, useQueryClient } from "@tanstack/react-query";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import type { Market, UpdateMarketRequest } from "@/shared/api/contract-models";
import { makePrivateKey, useAccessToken } from "@/shared/api/private-data";
import { defaultLanguage, findLanguage, type LanguageCode } from "@/shared/language/language-code";

const MARKETS_KEY = "admin-markets";

/** Every market of the shop, also those that are closed: they still have listings and orders. */
export function useMarketList() {
  const currentToken = useAccessToken();
  return useQuery({
    queryKey: makePrivateKey(currentToken, MARKETS_KEY),
    queryFn: async ({ signal: abortSignal }) => {
      const { items: marketItems } = await readAnswer(
        shopApi.GET("/v1/admin/markets", { signal: abortSignal }),
      );
      return marketItems;
    },
  });
}

/** Returns how to change a market. A new default also changes the old one, so all are read again. */
export function useChangeMarket() {
  const queryClient = useQueryClient();
  const currentToken = useAccessToken();
  return async (marketCode: string, changeBody: UpdateMarketRequest) => {
    const changedMarket = await readAnswer(
      shopApi.PATCH("/v1/admin/markets/{market_code}", {
        params: { path: { market_code: marketCode } },
        body: changeBody,
      }),
    );
    // The form of a category asks for a name in this language from now on.
    if (changedMarket.is_default) defaultLanguage.writeText(findLanguage(changedMarket.locale) ?? null);
    await queryClient.invalidateQueries({ queryKey: makePrivateKey(currentToken, MARKETS_KEY) });
    return changedMarket;
  };
}

/** How prices of the market are written. A market in another language gets the English way. */
export const getPriceLanguage = (market: Market): LanguageCode => findLanguage(market.locale) ?? "en";
