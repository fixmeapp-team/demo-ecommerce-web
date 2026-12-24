import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { makeProductQuery } from "@/features/catalog/catalog-api";
import { useAccessToken } from "@/shared/api/private-data";
import { showToast } from "@/shared/components/toast-store";
import { getLanguageCode } from "@/shared/language/language-code";
import { interfaceTextMap, translateText } from "@/shared/language/use-language";
import { makeCartKey, makeMergeKey } from "./customer-cart";
import { readGuestCart } from "./guest-cart";
import { mergeGuestCart } from "./merge-guest-cart";

const RETRY_DELAY_MS = 10_000;

/** Moves the guest's cart to the customer as soon as somebody is signed in. Shows nothing itself. */
export function GuestCartMerge() {
  const queryClient = useQueryClient();
  const currentToken = useAccessToken();
  const [tryCount, setTryCount] = useState(0);
  const { mutateAsync: moveCart } = useMutation({
    mutationKey: makeMergeKey(currentToken),
    mutationFn: async () => {
      const cartKey = makeCartKey(currentToken);
      if (readGuestCart().length === 0) return { refusedIds: [], isInterrupted: false };
      const mergeResult = await mergeGuestCart(async (customerCart) => {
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
      const { refusedIds, isInterrupted } = await moveCart();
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
  }, [currentToken, moveCart, queryClient, tryCount]);

  return null;
}
