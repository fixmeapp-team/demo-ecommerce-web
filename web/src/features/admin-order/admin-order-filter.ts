import { MAX_SEARCH_LENGTH } from "@/features/catalog/product-filter";
import {
  makeOrderQuery,
  readOrderFilter,
  writeOrderFilter,
  type OrderFilter,
} from "@/features/order/order-filter";
import { getDayEnd, getDayStart, isRealDay, type DayText } from "./day-range";

/** It lives in the address: `/admin/orders?q=an@example.com&status=paid&from=2026-12-01&to=2026-12-24`. */
export type AdminOrderFilter = OrderFilter & {
  searchText: string;
  /** Both days are included, in the admin's time zone. Empty when not chosen. */
  firstDay: DayText;
  lastDay: DayText;
  /** The id of a customer, or empty. */
  customerId: string;
};

/** Wrong values, such as an edited address, count as not chosen. */
export function readAdminOrderFilter(searchParams: URLSearchParams): AdminOrderFilter {
  const [firstDay = "", lastDay = ""] = ["from", "to"].map((dayName) => {
    const dayText = searchParams.get(dayName) ?? "";
    return isRealDay(dayText) ? dayText : "";
  });
  return {
    ...readOrderFilter(searchParams),
    searchText: (searchParams.get("q") ?? "").trim().slice(0, MAX_SEARCH_LENGTH),
    firstDay,
    lastDay: isWrongRange(firstDay, lastDay) ? "" : lastDay,
    customerId: searchParams.get("customer") ?? "",
  };
}

export function isWrongRange(firstDay: DayText, lastDay: DayText): boolean {
  return firstDay !== "" && lastDay !== "" && lastDay < firstDay;
}

export function writeAdminOrderFilter(orderFilter: AdminOrderFilter): URLSearchParams {
  const searchParams = writeOrderFilter(orderFilter);
  if (orderFilter.searchText !== "") searchParams.set("q", orderFilter.searchText);
  if (orderFilter.firstDay !== "") searchParams.set("from", orderFilter.firstDay);
  if (orderFilter.lastDay !== "") searchParams.set("to", orderFilter.lastDay);
  if (orderFilter.customerId !== "") searchParams.set("customer", orderFilter.customerId);
  return searchParams;
}

/** The same filter as the query of the API, which wants the times in UTC. */
export function makeAdminOrderQuery(orderFilter: AdminOrderFilter) {
  const startTime = getDayStart(orderFilter.firstDay);
  const endTime = getDayEnd(orderFilter.lastDay);
  return {
    ...makeOrderQuery(orderFilter),
    ...(orderFilter.searchText === "" ? {} : { q: orderFilter.searchText }),
    ...(startTime === undefined ? {} : { "filter[created_at][gte]": startTime }),
    ...(endTime === undefined ? {} : { "filter[created_at][lte]": endTime }),
    ...(orderFilter.customerId === "" ? {} : { "filter[user_id]": orderFilter.customerId }),
  };
}
