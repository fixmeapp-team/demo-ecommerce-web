import type { OrderStatus } from "@/shared/api/contract-models";

/** In the order in which an order goes through them. */
export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "shipped",
  "delivered",
  "canceled",
] as const satisfies readonly OrderStatus[];

/** `sort` values of the order lists. The first one is the default. */
export const ORDER_SORTS = ["-created_at", "created_at", "-total", "total"] as const;
export type OrderSort = (typeof ORDER_SORTS)[number];

/** Totals in different currencies cannot be compared. */
export const DATE_SORTS: readonly OrderSort[] = ["-created_at", "created_at"];

/** What was chosen. It lives in the address: `/orders?status=paid,shipped&sort=-total`. */
export type OrderFilter = { orderStatuses: OrderStatus[]; sortOrder: OrderSort };

/** Wrong values, such as an edited address, count as not chosen. */
export function readOrderFilter(searchParams: URLSearchParams): OrderFilter {
  const statusTexts = (searchParams.get("status") ?? "").split(",");
  const sortText = searchParams.get("sort");
  return {
    orderStatuses: ORDER_STATUSES.filter((orderStatus) => statusTexts.includes(orderStatus)),
    sortOrder: ORDER_SORTS.find((sortOrder) => sortOrder === sortText) ?? ORDER_SORTS[0],
  };
}

/** The address for a filter, without what is not chosen. */
export function writeOrderFilter({ orderStatuses, sortOrder }: OrderFilter): URLSearchParams {
  const searchParams = new URLSearchParams();
  if (orderStatuses.length > 0) searchParams.set("status", orderStatuses.join(","));
  if (sortOrder !== ORDER_SORTS[0]) searchParams.set("sort", sortOrder);
  return searchParams;
}

/** The same filter as the query of the API. */
export function makeOrderQuery({ orderStatuses, sortOrder }: OrderFilter) {
  return {
    sort: sortOrder,
    ...(orderStatuses.length === 0 ? {} : { "filter[status]": orderStatuses.join(",") }),
  };
}
