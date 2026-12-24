import { useQuery } from "@tanstack/react-query";
import { makeOrderKey, makeOrdersKey, useOrderAction } from "@/features/order/order-cache";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import { useAccessToken } from "@/shared/api/private-data";
import { usePagedList } from "@/shared/api/use-paged-list";
import { makeAdminOrderQuery, type AdminOrderFilter } from "./admin-order-filter";

const ADMIN_AREA = "admin-orders";

export function useAdminOrderList(orderFilter: AdminOrderFilter) {
  const currentToken = useAccessToken();
  return usePagedList({
    queryKey: [...makeOrdersKey(currentToken, ADMIN_AREA), "list", orderFilter],
    fetchPage: (pageCursor, abortSignal) =>
      readAnswer(
        shopApi.GET("/v1/admin/orders", {
          params: {
            query: {
              ...makeAdminOrderQuery(orderFilter),
              include: "customer",
              include_total: true,
              ...(pageCursor === undefined ? {} : { cursor: pageCursor }),
            },
          },
          signal: abortSignal,
        }),
      ),
  });
}

export function useAdminOrder(orderId: string) {
  const currentToken = useAccessToken();
  return useQuery({
    queryKey: makeOrderKey(currentToken, ADMIN_AREA, orderId),
    queryFn: ({ signal: abortSignal }) =>
      readAnswer(
        shopApi.GET("/v1/admin/orders/{order_id}", {
          params: { path: { order_id: orderId } },
          signal: abortSignal,
        }),
      ),
    // Customers and other admins can change it at any time.
    staleTime: 0,
  });
}

export function useAdminOrderActions(orderId: string) {
  const orderPath = { params: { path: { order_id: orderId } } };
  return {
    shipOrder: useOrderAction(ADMIN_AREA, orderId, () =>
      readAnswer(shopApi.POST("/v1/admin/orders/{order_id}/ship", orderPath)),
    ),
    deliverOrder: useOrderAction(ADMIN_AREA, orderId, () =>
      readAnswer(shopApi.POST("/v1/admin/orders/{order_id}/deliver", orderPath)),
    ),
    cancelOrder: useOrderAction(ADMIN_AREA, orderId, () =>
      readAnswer(shopApi.POST("/v1/admin/orders/{order_id}/cancel", orderPath)),
    ),
  };
}
