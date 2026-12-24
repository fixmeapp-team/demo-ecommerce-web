import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { makeCartKey } from "@/features/cart/customer-cart";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import type { Order } from "@/shared/api/contract-models";
import { useAccessToken } from "@/shared/api/private-data";
import { usePagedList } from "@/shared/api/use-paged-list";
import type { OrderAttempt } from "./order-attempt";
import { makeOrderKey, makeOrdersKey, useOrderAction } from "./order-cache";
import { makeOrderQuery, type OrderFilter } from "./order-filter";

const MY_AREA = "my-orders";

export function useMyOrderList(orderFilter: OrderFilter) {
  const currentToken = useAccessToken();
  return usePagedList({
    queryKey: [...makeOrdersKey(currentToken, MY_AREA), "list", orderFilter],
    fetchPage: (pageCursor, abortSignal) =>
      readAnswer(
        shopApi.GET("/v1/me/orders", {
          params: {
            query: {
              ...makeOrderQuery(orderFilter),
              ...(pageCursor === undefined ? {} : { cursor: pageCursor }),
            },
          },
          signal: abortSignal,
        }),
      ),
  });
}

export function useMyOrder(orderId: string) {
  const currentToken = useAccessToken();
  return useQuery({
    queryKey: makeOrderKey(currentToken, MY_AREA, orderId),
    queryFn: ({ signal: abortSignal }) =>
      readAnswer(
        shopApi.GET("/v1/me/orders/{order_id}", {
          params: { path: { order_id: orderId } },
          signal: abortSignal,
        }),
      ),
    // The shop can change it at any time.
    staleTime: 0,
  });
}

/** Sending the same attempt again gives the first order, never a second one. */
export function sendOrderAttempt({ attemptKey, orderBody }: OrderAttempt): Promise<Order> {
  return readAnswer(
    shopApi.POST("/v1/me/orders", {
      params: { header: { "Idempotency-Key": attemptKey } },
      body: orderBody,
    }),
  );
}

/** Placing an order empties the cart. */
export function useReloadCart() {
  const queryClient = useQueryClient();
  const currentToken = useAccessToken();
  return useCallback(
    () => queryClient.invalidateQueries({ queryKey: makeCartKey(currentToken) }),
    [currentToken, queryClient],
  );
}

export function usePayOrder(orderId: string) {
  return useOrderAction(MY_AREA, orderId, ({ isDeclined }: { isDeclined: boolean }) =>
    readAnswer(
      shopApi.POST("/v1/me/orders/{order_id}/pay", {
        params: {
          path: { order_id: orderId },
          // One successful payment for each order, however often it is sent. A declined one does not count.
          header: { "Idempotency-Key": `pay-${orderId}` },
        },
        body: { payment_method: "fake_card", test_outcome: isDeclined ? "failed" : "succeeded" },
      }),
    ),
  );
}

export function useCancelOrder(orderId: string) {
  return useOrderAction(MY_AREA, orderId, () =>
    readAnswer(shopApi.POST("/v1/me/orders/{order_id}/cancel", { params: { path: { order_id: orderId } } })),
  );
}
