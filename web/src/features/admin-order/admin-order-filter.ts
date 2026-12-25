import { makeDayQuery, readDayRange, writeDayRange, type DayRange } from "@/features/admin/day-range";
import { MAX_SEARCH_LENGTH } from "@/features/catalog/product-filter";
import {
  makeOrderQuery,
  readOrderFilter,
  writeOrderFilter,
  type OrderFilter,
} from "@/features/order/order-filter";

/** Where all orders of the web app come from. */
const DEFAULT_MARKET = "vn";

/** It lives in the address: `/orders?q=an@example.com&status=paid&from=2026-12-01&to=2026-12-24`. */
export type AdminOrderFilter = OrderFilter &
  DayRange & {
    searchText: string;
    /** The id of a customer, or empty. */
    customerId: string;
  };

/** Wrong values, such as an edited address, count as not chosen. */
export function readAdminOrderFilter(searchParams: URLSearchParams): AdminOrderFilter {
  return {
    ...readOrderFilter(searchParams),
    ...readDayRange(searchParams),
    searchText: (searchParams.get("q") ?? "").trim().slice(0, MAX_SEARCH_LENGTH),
    customerId: searchParams.get("customer") ?? "",
  };
}

export function writeAdminOrderFilter(orderFilter: AdminOrderFilter): URLSearchParams {
  const searchParams = writeOrderFilter(orderFilter);
  if (orderFilter.searchText !== "") searchParams.set("q", orderFilter.searchText);
  writeDayRange(orderFilter, searchParams);
  if (orderFilter.customerId !== "") searchParams.set("customer", orderFilter.customerId);
  return searchParams;
}

/** The same filter as the query of the API. */
export function makeAdminOrderQuery(orderFilter: AdminOrderFilter) {
  return {
    ...makeOrderQuery(orderFilter),
    // The API compares totals within one market only.
    ...(orderFilter.sortOrder.endsWith("total") ? { market: DEFAULT_MARKET } : {}),
    ...(orderFilter.searchText === "" ? {} : { q: orderFilter.searchText }),
    ...makeDayQuery(orderFilter),
    ...(orderFilter.customerId === "" ? {} : { "filter[user_id]": orderFilter.customerId }),
  };
}
