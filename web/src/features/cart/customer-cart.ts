import { queryOptions, useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import { describeProblem } from "@/shared/api/api-problem";
import type { Cart } from "@/shared/api/contract-models";
import { makePrivateKey, useAccessToken } from "@/shared/api/private-data";
import { showToast } from "@/shared/components/toast-store";
import { useLanguage } from "@/shared/language/use-language";
import { getCurrentMarket } from "@/shared/market/current-market";
import { useGuestCart } from "./guest-cart";
import type { MergeResult } from "./merge-guest-cart";

const CART_MUTATION_KEY = ["cart-change"];

/** A customer has one cart for each market. Without `marketCode`, it is the one of the current market. */
export const makeCartKey = (currentToken: string | null, marketCode = getCurrentMarket().code) =>
  makePrivateKey(currentToken, "cart", marketCode);

export const makeCartQuery = (currentToken: string | null, marketCode = getCurrentMarket().code) =>
  queryOptions({
    queryKey: makeCartKey(currentToken, marketCode),
    queryFn: ({ signal: abortSignal }) =>
      readAnswer(
        shopApi.GET("/v1/me/cart", {
          params: { header: { "X-Market": marketCode } },
          signal: abortSignal,
        }),
      ),
    enabled: currentToken !== null,
    staleTime: 0,
  });

/** The cart that the API keeps. Read again whenever a page shows it, because prices and stock change. */
export function useCustomerCart() {
  return useQuery(makeCartQuery(useAccessToken()));
}

/** Marks the moves of the guest's carts to this customer. What each of them is given is the code of a market. */
export const makeMergeKey = (currentToken: string | null) => ["guest-cart-merge", currentToken];

/**
 * The guest's products are on their way to the customer's cart, which is not
 * complete before. When they could not be sent, the cart is shown without them.
 */
export function useIsCartIncomplete(): boolean {
  const currentToken = useAccessToken();
  const hasGuestItems = useGuestCart().length > 0;
  const interruptedMoves = useMutationState({
    filters: {
      mutationKey: makeMergeKey(currentToken),
      predicate: ({ state: moveState }) =>
        moveState.variables === getCurrentMarket().code &&
        (moveState.data as MergeResult | undefined)?.isInterrupted === true,
    },
  });
  return currentToken !== null && hasGuestItems && interruptedMoves.length === 0;
}

type CartChange = {
  sendChange: () => Promise<Cart>;
  /** What the cart will probably look like, shown until the API has answered. */
  previewChange?: (shownCart: Cart) => Cart;
};

/** Changes run one after the other, so that the last click is the one that counts. */
export function useCartChange() {
  const queryClient = useQueryClient();
  const { texts } = useLanguage();
  const cartKey = makeCartKey(useAccessToken());
  return useMutation({
    mutationKey: CART_MUTATION_KEY,
    scope: { id: "cart-change" },
    mutationFn: ({ sendChange }: CartChange) => sendChange(),
    onMutate: ({ previewChange }) => {
      // An answer that is on its way would undo the preview.
      void queryClient.cancelQueries({ queryKey: cartKey });
      queryClient.setQueryData<Cart>(cartKey, (shownCart) =>
        shownCart && previewChange ? previewChange(shownCart) : shownCart,
      );
    },
    onSuccess: (changedCart) => {
      // Only the last answer: earlier ones do not know the later clicks.
      if (queryClient.isMutating({ mutationKey: CART_MUTATION_KEY }) === 1) {
        queryClient.setQueryData(cartKey, changedCart);
      }
    },
    onError: (thrownError) => {
      showToast(describeProblem(thrownError, texts), { isProblem: true });
      return queryClient.invalidateQueries({ queryKey: cartKey });
    },
  });
}

/** Sums that follow from the lines: what is not available costs nothing. The API's own sums replace them with its answer. */
export function sumCart(shownCart: Cart): Cart {
  const itemCount = shownCart.items.reduce((runningCount, cartItem) => runningCount + cartItem.quantity, 0);
  const subtotal = shownCart.items
    .filter((cartItem) => cartItem.is_available)
    .reduce((runningTotal, cartItem) => runningTotal + cartItem.line_total, 0);
  return { ...shownCart, item_count: itemCount, subtotal, total: subtotal };
}

export const sendCartItem = (productId: string, quantity: number, marketCode = getCurrentMarket().code) =>
  readAnswer(
    shopApi.POST("/v1/me/cart/items", {
      params: { header: { "X-Market": marketCode } },
      body: { product_id: productId, quantity },
    }),
  );
