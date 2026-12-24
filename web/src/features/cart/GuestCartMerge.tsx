import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { makeProductQuery } from "@/features/catalog/catalog-api";
import { useAccessToken } from "@/shared/api/private-data";
import { showToast } from "@/shared/components/toast-store";
import { getLanguageCode } from "@/shared/language/language-code";
import { interfaceTextMap, translateText } from "@/shared/language/use-language";
import { makeCartKey } from "./customer-cart";
import { mergeGuestCart } from "./merge-guest-cart";

const RETRY_DELAY_MS = 10_000;

/** Moves the guest's cart to the customer as soon as somebody is signed in. Shows nothing itself. */
export function GuestCartMerge() {
  const queryClient = useQueryClient();
  const currentToken = useAccessToken();
  const [tryCount, setTryCount] = useState(0);

  useEffect(() => {
    if (currentToken === null) return;
    let isStopped = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const readProductName = async (productId: string) => {
      const languageCode = getLanguageCode();
      try {
        const productItem = await queryClient.ensureQueryData(makeProductQuery(productId));
        return translateText(productItem.name, languageCode);
      } catch {
        return interfaceTextMap[languageCode].cart.unknownProduct;
      }
    };

    const runMerge = async () => {
      const { mergedCart, refusedIds, isInterrupted } = await mergeGuestCart();
      if (mergedCart !== undefined) queryClient.setQueryData(makeCartKey(currentToken), mergedCart);
      if (refusedIds.length > 0) {
        const refusedNames = await Promise.all(refusedIds.map(readProductName));
        const texts = interfaceTextMap[getLanguageCode()];
        showToast(texts.cart.notMoved(refusedNames.join(", ")), { isProblem: true });
      }
      if (isInterrupted && !isStopped) {
        retryTimer = setTimeout(() => setTryCount((pastTries) => pastTries + 1), RETRY_DELAY_MS);
      }
    };

    void runMerge();
    return () => {
      isStopped = true;
      clearTimeout(retryTimer);
    };
  }, [currentToken, queryClient, tryCount]);

  return null;
}
