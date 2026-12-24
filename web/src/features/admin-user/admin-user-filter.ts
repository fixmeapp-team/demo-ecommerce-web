import { MAX_SEARCH_LENGTH } from "@/features/catalog/product-filter";
import type { Role } from "@/shared/api/contract-models";

export const ROLE_NAMES: Role[] = ["customer", "admin"];

export const ADMIN_USER_SORTS = ["-created_at", "first_name", "last_name"] as const;
export type AdminUserSort = (typeof ADMIN_USER_SORTS)[number];

/** It lives in the address: `/users?q=an&role=admin&blocked=true&sort=last_name`. */
export type AdminUserFilter = {
  searchText: string;
  /** Empty when not chosen. */
  roleName: Role | "";
  isBlocked: boolean | undefined;
  sortOrder: AdminUserSort;
};

/** Wrong values, such as an edited address, count as not chosen. */
export function readAdminUserFilter(searchParams: URLSearchParams): AdminUserFilter {
  const blockedText = searchParams.get("blocked") ?? "";
  return {
    searchText: (searchParams.get("q") ?? "").trim().slice(0, MAX_SEARCH_LENGTH),
    roleName: ROLE_NAMES.find((roleName) => roleName === searchParams.get("role")) ?? "",
    isBlocked: ["true", "false"].includes(blockedText) ? blockedText === "true" : undefined,
    sortOrder:
      ADMIN_USER_SORTS.find((offeredSort) => offeredSort === searchParams.get("sort")) ?? ADMIN_USER_SORTS[0],
  };
}

export function writeAdminUserFilter(userFilter: AdminUserFilter): URLSearchParams {
  const { searchText, roleName, isBlocked, sortOrder } = userFilter;
  const searchParams = new URLSearchParams();
  if (searchText !== "") searchParams.set("q", searchText);
  if (roleName !== "") searchParams.set("role", roleName);
  if (isBlocked !== undefined) searchParams.set("blocked", String(isBlocked));
  if (sortOrder !== ADMIN_USER_SORTS[0]) searchParams.set("sort", sortOrder);
  return searchParams;
}

/** The same filter as the query of the API. */
export function makeAdminUserQuery({ searchText, roleName, isBlocked, sortOrder }: AdminUserFilter) {
  return {
    sort: sortOrder,
    ...(searchText === "" ? {} : { q: searchText }),
    ...(roleName === "" ? {} : { "filter[role]": roleName }),
    ...(isBlocked === undefined ? {} : { "filter[is_blocked]": isBlocked }),
  };
}
