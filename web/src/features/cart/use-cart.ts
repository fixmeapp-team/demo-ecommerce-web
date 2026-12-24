import { useQueries } from "@tanstack/react-query";
import { makeProductQuery } from "@/features/catalog/catalog-api";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import { hasProblemCode } from "@/shared/api/api-problem";
import type { Cart, Product } from "@/shared/api/contract-models";
import { useAccessToken } from "@/shared/api/private-data";
import { showToast } from "@/shared/components/toast-store";
import { useLanguage } from "@/shared/language/use-language";
import { getCurrentMarket } from "@/shared/market/current-market";
import { sendCartItem, sumCart, useCartChange, useCustomerCart, useIsCartIncomplete } from "./customer-cart";
import {
  addGuestItem,
  changeGuestItem,
  emptyGuestCart,
  removeGuestItem,
  useGuestCart,
  type GuestItem,
} from "./guest-cart";

/** One line, the same for guests and customers. */
export type CartLine = {
  /** The API's id of the cart item. For guests, the product's id. */
  lineId: string;
  productId: string;
  /** `null` when a guest's product is no longer sold: the API does not tell its name. */
  productName: string | null;
  imageUrl: string | null;
  quantity: number;
  unitPrice: number;
  /** How many can be ordered now. */
  availableQuantity: number;
};

export type CartView = {
  /** `undefined` while the cart loads. */
  cartLines: CartLine[] | undefined;
  itemCount: number;
  totalPrice: number;
  currencyCode: string;
  cartError: unknown;
  reloadCart: () => void;
};

export function canOrderLine(cartLine: CartLine): boolean {
  return cartLine.availableQuantity >= cartLine.quantity;
}

function listCustomerLines(customerCart: Cart): CartLine[] {
  return customerCart.items.map((cartItem) => ({
    lineId: cartItem.id,
    productId: cartItem.product_id,
    productName: cartItem.product.name,
    imageUrl: cartItem.product.image_url,
    quantity: cartItem.quantity,
    unitPrice: cartItem.unit_price,
    availableQuantity: cartItem.is_available ? cartItem.available_quantity : 0,
  }));
}

function makeGuestLine({ productId, quantity }: GuestItem, productItem: Product | undefined): CartLine {
  return {
    lineId: productId,
    productId,
    productName: productItem?.name ?? null,
    imageUrl: productItem?.image_url ?? null,
    quantity,
    unitPrice: productItem?.price ?? 0,
    // Visitors do not see how many there are, only whether there are any.
    availableQuantity: productItem?.is_in_stock ? quantity : 0,
  };
}

/** The guest's cart has only ids and quantities. Names, prices and stock are read when it is shown. */
function useGuestCartView(): CartView {
  const guestItems = useGuestCart();
  const productQueries = useQueries({
    queries: guestItems.map((guestItem) => ({ ...makeProductQuery(guestItem.productId), staleTime: 0 })),
  });
  const failedQuery = productQueries.find(
    (productQuery) =>
      productQuery.data === undefined &&
      productQuery.error &&
      !hasProblemCode(productQuery.error, "not_found"),
  );
  const isLoading = productQueries.some((productQuery) => productQuery.isPending);
  const cartLines = guestItems.map((guestItem, itemIndex) => {
    const productQuery = productQueries[itemIndex];
    const isGone = hasProblemCode(productQuery?.error, "not_found");
    return makeGuestLine(guestItem, isGone ? undefined : productQuery?.data);
  });
  return {
    cartLines: isLoading || failedQuery ? undefined : cartLines,
    itemCount: guestItems.reduce((runningCount, guestItem) => runningCount + guestItem.quantity, 0),
    totalPrice: cartLines
      .filter((cartLine) => cartLine.availableQuantity > 0)
      .reduce((runningTotal, cartLine) => runningTotal + cartLine.unitPrice * cartLine.quantity, 0),
    currencyCode: getCurrentMarket().currency,
    cartError: failedQuery?.error,
    reloadCart: () => {
      for (const productQuery of productQueries) void productQuery.refetch();
    },
  };
}

/** The cart of the customer or the guest, whoever is here. */
export function useCart(): CartView {
  const isSignedIn = useAccessToken() !== null;
  const guestView = useGuestCartView();
  const { data: customerCart, error: cartError, refetch: reloadCart } = useCustomerCart();
  const isIncomplete = useIsCartIncomplete();
  if (!isSignedIn) return guestView;
  return {
    cartLines: customerCart && !isIncomplete ? listCustomerLines(customerCart) : undefined,
    itemCount: customerCart?.item_count ?? 0,
    totalPrice: customerCart?.total ?? 0,
    currencyCode: customerCart?.currency ?? guestView.currencyCode,
    cartError,
    reloadCart: () => void reloadCart(),
  };
}

/** How many units are in the cart, for the header. Reads no products. */
export function useCartCount(): number {
  const isSignedIn = useAccessToken() !== null;
  const guestItems = useGuestCart();
  const { data: customerCart } = useCustomerCart();
  if (isSignedIn) return customerCart?.item_count ?? 0;
  return guestItems.reduce((runningCount, guestItem) => runningCount + guestItem.quantity, 0);
}

/** What can be done with the cart. Problems are shown as a message over the page. */
export function useCartActions() {
  const isSignedIn = useAccessToken() !== null;
  const { texts } = useLanguage();
  const cartChange = useCartChange();

  const addProduct = async (productId: string, quantity: number): Promise<void> => {
    if (isSignedIn) {
      try {
        await cartChange.mutateAsync({ sendChange: () => sendCartItem(productId, quantity) });
      } catch {
        return; // The mutation has shown the problem.
      }
    } else {
      const limitCode = addGuestItem(productId, quantity);
      if (limitCode !== undefined) {
        const limitText =
          limitCode === "too_many_items" ? texts.cart.tooManyProducts : texts.cart.tooManyUnits;
        showToast(limitText, { isProblem: true });
        return;
      }
    }
    showToast(texts.cart.added);
  };

  const changeQuantity = ({ lineId, productId }: CartLine, quantity: number) => {
    if (!isSignedIn) return changeGuestItem({ productId, quantity });
    cartChange.mutate({
      sendChange: () =>
        readAnswer(
          shopApi.PATCH("/v1/me/cart/items/{cart_item_id}", {
            params: { path: { cart_item_id: lineId } },
            body: { quantity },
          }),
        ),
      previewChange: (shownCart) =>
        sumCart({
          ...shownCart,
          items: shownCart.items.map((cartItem) =>
            cartItem.id === lineId
              ? { ...cartItem, quantity, line_total: cartItem.unit_price * quantity }
              : cartItem,
          ),
        }),
    });
  };

  const removeLine = ({ lineId, productId }: CartLine) => {
    if (!isSignedIn) return removeGuestItem(productId);
    cartChange.mutate({
      sendChange: () =>
        readAnswer(
          shopApi.DELETE("/v1/me/cart/items/{cart_item_id}", { params: { path: { cart_item_id: lineId } } }),
        ),
      previewChange: (shownCart) =>
        sumCart({ ...shownCart, items: shownCart.items.filter((cartItem) => cartItem.id !== lineId) }),
    });
  };

  const emptyCart = () => {
    if (!isSignedIn) return emptyGuestCart();
    cartChange.mutate({
      sendChange: () => readAnswer(shopApi.DELETE("/v1/me/cart")),
      previewChange: (shownCart) => sumCart({ ...shownCart, items: [] }),
    });
  };

  return { addProduct, changeQuantity, removeLine, emptyCart };
}
