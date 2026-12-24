import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { hasProblemCode } from "@/shared/api/api-problem";
import type { Order } from "@/shared/api/contract-models";
import { makePrivateKey, useAccessToken } from "@/shared/api/private-data";

/** Customers and admins see the same order differently, so each area keeps its own copy. */
export type OrderArea = "my-orders" | "admin-orders";

export const makeOrdersKey = (currentToken: string | null, orderArea: OrderArea) =>
  makePrivateKey(currentToken, orderArea);

export const makeOrderKey = (currentToken: string | null, orderArea: OrderArea, orderId: string) =>
  makePrivateKey(currentToken, orderArea, "one", orderId);

/** Keeps the answer of an action on an order, and lets the lists be read again. */
export function useKeepOrder(orderArea: OrderArea) {
  const queryClient = useQueryClient();
  const currentToken = useAccessToken();
  return useCallback(
    (changedOrder: Order) => {
      // Before the single order: its key starts with the key of all orders.
      void queryClient.invalidateQueries({
        queryKey: makeOrdersKey(currentToken, orderArea),
        refetchType: "none",
      });
      // An answer may leave out parts that are only included on request, such as the customer.
      queryClient.setQueryData<Order>(
        makeOrderKey(currentToken, orderArea, changedOrder.id),
        (shownOrder) => ({ ...shownOrder, ...changedOrder }),
      );
    },
    [currentToken, orderArea, queryClient],
  );
}

/**
 * An action on one order. When the order has moved on meanwhile, in another tab
 * or by somebody else, it is read again, so that the page shows where it really is.
 */
export function useOrderAction<ActionInput = void>(
  orderArea: OrderArea,
  orderId: string,
  sendAction: (actionInput: ActionInput) => Promise<Order>,
) {
  const queryClient = useQueryClient();
  const currentToken = useAccessToken();
  const keepOrder = useKeepOrder(orderArea);
  return useMutation({
    mutationFn: sendAction,
    onSuccess: keepOrder,
    onError: async (thrownError) => {
      if (!hasProblemCode(thrownError, "invalid_state")) return;
      await queryClient.invalidateQueries({ queryKey: makeOrderKey(currentToken, orderArea, orderId) });
    },
  });
}
