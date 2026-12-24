import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { makeProductQuery } from "@/features/catalog/catalog-api";
import { useAccessToken } from "@/shared/api/private-data";
import { showToast } from "@/shared/components/toast-store";
import { getLanguageCode } from "@/shared/language/language-code";
import { interfaceTextMap } from "@/shared/language/use-language";
import { getCurrentMarket, listOpenMarkets } from "@/shared/market/current-market";
import { makeCartKey, makeMergeKey } from "./customer-cart";
import { readGuestCart } from "./guest-cart";
import { mergeGuestCart } from "./merge-guest-cart";

const RETRY_DELAY_MS = 10_000;

/** Moves the guest's carts, one of each market, to the customer as soon as somebody is signed in. Shows nothing itself. */
export function GuestCartMerge() {
  const queryClient = useQueryClient();
  const currentToken = useAccessToken();
  const [tryCount, setTryCount] = useState(0);
  const { mutateAsync: moveCart } = useMutation({
    mutationKey: makeMergeKey(currentToken),
    mutationFn: async (marketCode: string) => {
      const cartKey = makeCartKey(currentToken, marketCode);
      if (readGuestCart(marketCode).length === 0) return { refusedIds: [], isInterrupted: false };
      const mergeResult = await mergeGuestCart(marketCode, async (customerCart) => {
        // An answer that is on its way does not know the moved products.
        await queryClient.cancelQueries({ queryKey: cartKey });
        queryClient.setQueryData(cartKey, customerCart);
      });
      // Another tab may have moved them.
      await queryClient.invalidateQueries({ queryKey: cartKey });
      return mergeResult;
    },
  });

  useEffect(() => {
    if (currentToken === null) return;
    let isStopped = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const readProductName = async (productId: string, marketCode: string) => {
      try {
        const productItem = await queryClient.ensureQueryData(makeProductQuery(productId, marketCode));
        return productItem.name;
      } catch {
        return interfaceTextMap[getLanguageCode()].cart.unknownProduct;
      }
    };

    /** Returns whether the products of the market are moved, as far as the API takes them. */
    const moveMarket = async (marketCode: string): Promise<boolean> => {
      const { refusedIds, isInterrupted } = await moveCart(marketCode);
      if (refusedIds.length > 0) {
        const refusedNames = await Promise.all(
          refusedIds.map((productId) => readProductName(productId, marketCode)),
        );
        const texts = interfaceTextMap[getLanguageCode()];
        showToast(texts.cart.notMoved(refusedNames.join(", ")), { isProblem: true });
      }
      return !isInterrupted;
    };

    const runMerge = async () => {
      const { code: currentCode } = getCurrentMarket();
      const otherCodes = listOpenMarkets()
        .map((market) => market.code)
        .filter((marketCode) => marketCode !== currentCode);
      let isEverythingMoved = true;
      // The cart that the customer sees goes first.
      for (const marketCode of [currentCode, ...otherCodes]) {
        const isMoved = await moveMarket(marketCode);
        isEverythingMoved &&= isMoved;
      }
      if (!isEverythingMoved && !isStopped) {
        retryTimer = setTimeout(() => setTryCount((pastTries) => pastTries + 1), RETRY_DELAY_MS);
      }
    };

    void runMerge();
    return () => {
      isStopped = true;
      clearTimeout(retryTimer);
    };
  }, [currentToken, moveCart, queryClient, tryCount]);

  return null;
}
