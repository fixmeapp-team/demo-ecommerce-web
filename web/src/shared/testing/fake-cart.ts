import { HttpResponse } from "msw";
import type { CartItem } from "@/shared/api/contract-models";
import { answerRequest } from "./fake-api";
import { makeCart, makeCartItem } from "./sample-shop";

/** Plays the customer's cart: adding, changing and removing work as in the API. */
export function playCustomerCart(...startItems: CartItem[]) {
  let cartItems = startItems;
  const answerCart = () => HttpResponse.json(makeCart(...cartItems));
  answerRequest("get", "/v1/me/cart", answerCart);
  const addRequests = answerRequest("post", "/v1/me/cart/items", async ({ request: apiRequest }) => {
    const { product_id: productId, quantity } = (await apiRequest.json()) as {
      product_id: string;
      quantity: number;
    };
    const sameItem = cartItems.find((cartItem) => cartItem.product_id === productId);
    const newItem = makeCartItem({ product_id: productId, quantity: (sameItem?.quantity ?? 0) + quantity });
    cartItems = [...cartItems.filter((cartItem) => cartItem !== sameItem), newItem];
    return answerCart();
  });
  const changeRequests = answerRequest(
    "patch",
    "/v1/me/cart/items/:lineId",
    async ({ request: apiRequest, params }) => {
      const { quantity } = (await apiRequest.json()) as { quantity: number };
      cartItems = cartItems.map((cartItem) =>
        cartItem.id === params.lineId
          ? makeCartItem({ product_id: cartItem.product_id, quantity })
          : cartItem,
      );
      return answerCart();
    },
  );
  answerRequest("delete", "/v1/me/cart/items/:lineId", ({ params }) => {
    cartItems = cartItems.filter((cartItem) => cartItem.id !== params.lineId);
    return answerCart();
  });
  answerRequest("delete", "/v1/me/cart", () => {
    cartItems = [];
    return answerCart();
  });
  return {
    addRequests,
    changeRequests,
    /** `{ "product-1": 2 }` */
    readQuantityMap: () =>
      Object.fromEntries(cartItems.map((cartItem) => [cartItem.product_id, cartItem.quantity])),
  };
}
