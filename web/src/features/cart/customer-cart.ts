import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import { describeProblem } from "@/shared/api/api-problem";
import type { Cart } from "@/shared/api/contract-models";
import { makePrivateKey, useAccessToken } from "@/shared/api/private-data";
import { showToast } from "@/shared/components/toast-store";
import { useLanguage } from "@/shared/language/use-language";

const CART_MUTATION_KEY = ["cart-change"];

export const makeCartKey = (currentToken: string | null) => makePrivateKey(currentToken, "cart");

/** The cart that the API keeps. Read again whenever a page shows it, because prices and stock change. */
export function useCustomerCart() {
  const currentToken = useAccessToken();
  return useQuery({
    queryKey: makeCartKey(currentToken),
    queryFn: ({ signal: abortSignal }) => readAnswer(shopApi.GET("/v1/me/cart", { signal: abortSignal })),
    enabled: currentToken !== null,
    staleTime: 0,
  });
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

/** Sums that follow from the lines. The API's own sums replace them with its answer. */
export function sumCart(shownCart: Cart): Cart {
  const itemCount = shownCart.items.reduce((runningCount, cartItem) => runningCount + cartItem.quantity, 0);
  const subtotal = shownCart.items.reduce((runningTotal, cartItem) => runningTotal + cartItem.line_total, 0);
  return { ...shownCart, item_count: itemCount, subtotal, total: subtotal };
}

export const sendCartItem = (productId: string, quantity: number) =>
  readAnswer(shopApi.POST("/v1/me/cart/items", { body: { product_id: productId, quantity } }));
