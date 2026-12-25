import { useQuery } from "@tanstack/react-query";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import type { Market } from "@/shared/api/contract-models";
import { makePrivateKey, useAccessToken } from "@/shared/api/private-data";
import { findLanguage, type LanguageCode } from "@/shared/language/language-code";

/** The markets of the shop, the default one first. */
export function useMarketList() {
  const currentToken = useAccessToken();
  return useQuery({
    queryKey: makePrivateKey(currentToken, "admin-markets"),
    queryFn: async ({ signal: abortSignal }) => {
      const { items: marketItems } = await readAnswer(shopApi.GET("/v1/markets", { signal: abortSignal }));
      return marketItems;
    },
  });
}

/** How prices of the market are written. A market in another language gets the English way. */
export const getPriceLanguage = (market: Market): LanguageCode => findLanguage(market.locale) ?? "en";
