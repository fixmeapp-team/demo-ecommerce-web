import { HttpResponse, type DefaultBodyType, type StrictRequest } from "msw";
import type { CartItem, Market } from "@/shared/api/contract-models";
import { answerRequest } from "./fake-api";
import { makeCart, makeCartItem, WORLD_MARKET } from "./sample-shop";

/** Plays the customer's cart in the market International: adding, changing and removing work as in the API. */
export const playCustomerCart = (...startItems: CartItem[]) =>
  playMarketCarts([{ market: WORLD_MARKET, startItems }]);

/** Plays the carts of several markets. The ones not named are empty. */
export function playMarketCarts(marketCarts: { market: Market; startItems: CartItem[] }[]) {
  const cartMap = new Map(marketCarts.map(({ market, startItems }) => [market.code, startItems]));
  const readMarket = (apiRequest: StrictRequest<DefaultBodyType>) => apiRequest.headers.get("X-Market") ?? "";
  const listItems = (marketCode: string) => cartMap.get(marketCode) ?? [];
  const answerCart = (marketCode: string) =>
    HttpResponse.json({ ...makeCart(...listItems(marketCode)), market_code: marketCode });

  answerRequest("get", "/v1/me/cart", ({ request: apiRequest }) => answerCart(readMarket(apiRequest)));
  const addRequests = answerRequest("post", "/v1/me/cart/items", async ({ request: apiRequest }) => {
    const { product_id: productId, quantity } = (await apiRequest.json()) as {
      product_id: string;
      quantity: number;
    };
    const marketCode = readMarket(apiRequest);
    const cartItems = listItems(marketCode);
    const sameItem = cartItems.find((cartItem) => cartItem.product_id === productId);
    const newItem = makeCartItem({ product_id: productId, quantity: (sameItem?.quantity ?? 0) + quantity });
    cartMap.set(marketCode, [...cartItems.filter((cartItem) => cartItem !== sameItem), newItem]);
    return answerCart(marketCode);
  });
  const changeRequests = answerRequest(
    "patch",
    "/v1/me/cart/items/:lineId",
    async ({ request: apiRequest, params }) => {
      const { quantity } = (await apiRequest.json()) as { quantity: number };
      const marketCode = readMarket(apiRequest);
      cartMap.set(
        marketCode,
        listItems(marketCode).map((cartItem) =>
          cartItem.id === params.lineId
            ? makeCartItem({ product_id: cartItem.product_id, quantity })
            : cartItem,
        ),
      );
      return answerCart(marketCode);
    },
  );
  answerRequest("delete", "/v1/me/cart/items/:lineId", ({ request: apiRequest, params }) => {
    const marketCode = readMarket(apiRequest);
    cartMap.set(
      marketCode,
      listItems(marketCode).filter((cartItem) => cartItem.id !== params.lineId),
    );
    return answerCart(marketCode);
  });
  answerRequest("delete", "/v1/me/cart", ({ request: apiRequest }) => {
    cartMap.delete(readMarket(apiRequest));
    return answerCart(readMarket(apiRequest));
  });
  return {
    addRequests,
    changeRequests,
    /** `{ "product-1": 2 }` */
    readQuantityMap: (marketCode = WORLD_MARKET.code) =>
      Object.fromEntries(listItems(marketCode).map((cartItem) => [cartItem.product_id, cartItem.quantity])),
  };
}
