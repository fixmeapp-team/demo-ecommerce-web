import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { makeCartKey } from "@/features/cart/customer-cart";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import { hasProblemCode } from "@/shared/api/api-problem";
import type { Order } from "@/shared/api/contract-models";
import { makePrivateKey, useAccessToken } from "@/shared/api/private-data";
import { usePagedList } from "@/shared/api/use-paged-list";
import type { OrderAttempt } from "./order-attempt";
import { makeOrderQuery, type OrderFilter } from "./order-filter";

const makeOrdersKey = (currentToken: string | null) => makePrivateKey(currentToken, "orders");
const makeOrderKey = (currentToken: string | null, orderId: string) =>
  makePrivateKey(currentToken, "orders", "one", orderId);

export function useMyOrderList(orderFilter: OrderFilter) {
  const currentToken = useAccessToken();
  return usePagedList({
    queryKey: makePrivateKey(currentToken, "orders", "list", orderFilter),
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
    queryKey: makeOrderKey(currentToken, orderId),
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

/** Keeps the answer of an action on an order, and reads again what it changed. */
export function useKeepOrder() {
  const queryClient = useQueryClient();
  const currentToken = useAccessToken();
  return useCallback(
    (changedOrder: Order) => {
      // Before the single order: its key starts with the key of all orders.
      void queryClient.invalidateQueries({ queryKey: makeOrdersKey(currentToken), refetchType: "none" });
      queryClient.setQueryData(makeOrderKey(currentToken, changedOrder.id), changedOrder);
    },
    [currentToken, queryClient],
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

/**
 * An action on one order. When the order has moved on meanwhile, in another tab
 * or by an admin, it is read again, so that the page shows where it really is.
 */
export function useOrderAction<ActionInput = void>(
  orderId: string,
  sendAction: (actionInput: ActionInput) => Promise<Order>,
) {
  const queryClient = useQueryClient();
  const currentToken = useAccessToken();
  const keepOrder = useKeepOrder();
  return useMutation({
    mutationFn: sendAction,
    onSuccess: keepOrder,
    onError: async (thrownError) => {
      if (!hasProblemCode(thrownError, "invalid_state")) return;
      await queryClient.invalidateQueries({ queryKey: makeOrderKey(currentToken, orderId) });
    },
  });
}

export function usePayOrder(orderId: string) {
  return useOrderAction(orderId, ({ isDeclined }: { isDeclined: boolean }) =>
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
  return useOrderAction(orderId, () =>
    readAnswer(shopApi.POST("/v1/me/orders/{order_id}/cancel", { params: { path: { order_id: orderId } } })),
  );
}
