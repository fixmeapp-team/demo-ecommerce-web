import { makeDayQuery, readDayRange, writeDayRange, type DayRange } from "@/features/admin/day-range";
import { MAX_SEARCH_LENGTH } from "@/features/catalog/product-filter";

/** `target_type` values that can be chosen. */
export const TARGET_TYPES = ["product", "category", "order", "user", "settings"] as const;
export type TargetType = (typeof TARGET_TYPES)[number];

/** It lives in the address: `/changes?q=SPK&type=product&admin=…&target=…&from=2026-12-01`. */
export type ChangeFilter = DayRange & {
  searchText: string;
  targetType: TargetType | "";
  /** Ids, or empty. */
  adminId: string;
  targetId: string;
};

/** Wrong values, such as an edited address, count as not chosen. */
export function readChangeFilter(searchParams: URLSearchParams): ChangeFilter {
  return {
    ...readDayRange(searchParams),
    searchText: (searchParams.get("q") ?? "").trim().slice(0, MAX_SEARCH_LENGTH),
    targetType: TARGET_TYPES.find((targetType) => targetType === searchParams.get("type")) ?? "",
    adminId: searchParams.get("admin") ?? "",
    targetId: searchParams.get("target") ?? "",
  };
}

export function writeChangeFilter(changeFilter: ChangeFilter): URLSearchParams {
  const { searchText, targetType, adminId, targetId } = changeFilter;
  const searchParams = new URLSearchParams();
  if (searchText !== "") searchParams.set("q", searchText);
  if (targetType !== "") searchParams.set("type", targetType);
  if (adminId !== "") searchParams.set("admin", adminId);
  if (targetId !== "") searchParams.set("target", targetId);
  writeDayRange(changeFilter, searchParams);
  return searchParams;
}

/** The same filter as the query of the API. */
export function makeChangeQuery(changeFilter: ChangeFilter) {
  const { searchText, targetType, adminId, targetId } = changeFilter;
  return {
    ...makeDayQuery(changeFilter),
    ...(searchText === "" ? {} : { q: searchText }),
    ...(targetType === "" ? {} : { "filter[target_type]": targetType }),
    ...(adminId === "" ? {} : { "filter[admin_id]": adminId }),
    ...(targetId === "" ? {} : { "filter[target_id]": targetId }),
  };
}
