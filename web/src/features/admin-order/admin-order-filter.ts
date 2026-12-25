import { makeDayQuery, readDayRange, writeDayRange, type DayRange } from "@/features/admin/day-range";
import { MAX_SEARCH_LENGTH } from "@/features/catalog/product-filter";
import {
  DATE_SORTS,
  makeOrderQuery,
  ORDER_SORTS,
  readOrderFilter,
  writeOrderFilter,
  type OrderFilter,
} from "@/features/order/order-filter";
import type { Market } from "@/shared/api/contract-models";

export const listOrderSorts = (marketCode: string | undefined) =>
  marketCode === undefined ? DATE_SORTS : ORDER_SORTS;

/** It lives in the address: `/orders?q=an@example.com&market=intl&status=paid&from=2026-12-01&to=2026-12-24`. */
export type AdminOrderFilter = OrderFilter &
  DayRange & {
    searchText: string;
    marketCode: string | undefined;
    /** The id of a customer, or empty. */
    customerId: string;
  };

/** Wrong values, such as an edited address, count as not chosen. */
export function readAdminOrderFilter(searchParams: URLSearchParams, marketItems: Market[]): AdminOrderFilter {
  const { orderStatuses, sortOrder } = readOrderFilter(searchParams);
  const marketCode = marketItems.find((market) => market.code === searchParams.get("market"))?.code;
  return {
    orderStatuses,
    marketCode,
    sortOrder: listOrderSorts(marketCode).includes(sortOrder) ? sortOrder : ORDER_SORTS[0],
    ...readDayRange(searchParams),
    searchText: (searchParams.get("q") ?? "").trim().slice(0, MAX_SEARCH_LENGTH),
    customerId: searchParams.get("customer") ?? "",
  };
}

export function writeAdminOrderFilter(orderFilter: AdminOrderFilter): URLSearchParams {
  const { marketCode, sortOrder } = orderFilter;
  const searchParams = writeOrderFilter({
    ...orderFilter,
    sortOrder: listOrderSorts(marketCode).includes(sortOrder) ? sortOrder : ORDER_SORTS[0],
  });
  if (marketCode !== undefined) searchParams.set("market", marketCode);
  if (orderFilter.searchText !== "") searchParams.set("q", orderFilter.searchText);
  writeDayRange(orderFilter, searchParams);
  if (orderFilter.customerId !== "") searchParams.set("customer", orderFilter.customerId);
  return searchParams;
}

/** The same filter as the query of the API. */
export function makeAdminOrderQuery(orderFilter: AdminOrderFilter) {
  return {
    ...makeOrderQuery(orderFilter),
    ...(orderFilter.marketCode === undefined ? {} : { market: orderFilter.marketCode }),
    ...(orderFilter.searchText === "" ? {} : { q: orderFilter.searchText }),
    ...makeDayQuery(orderFilter),
    ...(orderFilter.customerId === "" ? {} : { "filter[user_id]": orderFilter.customerId }),
  };
}
