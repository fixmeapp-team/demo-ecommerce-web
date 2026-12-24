import { MAX_SEARCH_LENGTH } from "@/features/catalog/product-filter";

/** `sort` values of `GET /v1/admin/products` that are offered. The first one is the default. */
export const ADMIN_PRODUCT_SORTS = [
  "-created_at",
  "name",
  "price",
  "-price",
  "stock_quantity",
  "-stock_quantity",
] as const;
export type AdminProductSort = (typeof ADMIN_PRODUCT_SORTS)[number];

/** It lives in the address: `/admin/products?q=loa&state=hidden&category=…&sort=price`. */
export type AdminProductFilter = {
  searchText: string;
  isActive: boolean | undefined;
  categoryId: string;
  sortOrder: AdminProductSort;
};

/** Wrong values, such as an edited address, count as not chosen. */
export function readAdminProductFilter(searchParams: URLSearchParams): AdminProductFilter {
  const stateText = searchParams.get("state");
  const sortText = searchParams.get("sort");
  return {
    searchText: (searchParams.get("q") ?? "").trim().slice(0, MAX_SEARCH_LENGTH),
    isActive: stateText === "shown" ? true : stateText === "hidden" ? false : undefined,
    categoryId: searchParams.get("category") ?? "",
    sortOrder: ADMIN_PRODUCT_SORTS.find((sortOrder) => sortOrder === sortText) ?? ADMIN_PRODUCT_SORTS[0],
  };
}

export function writeAdminProductFilter(productFilter: AdminProductFilter): URLSearchParams {
  const { searchText, isActive, categoryId, sortOrder } = productFilter;
  const searchParams = new URLSearchParams();
  if (searchText !== "") searchParams.set("q", searchText);
  if (isActive !== undefined) searchParams.set("state", isActive ? "shown" : "hidden");
  if (categoryId !== "") searchParams.set("category", categoryId);
  if (sortOrder !== ADMIN_PRODUCT_SORTS[0]) searchParams.set("sort", sortOrder);
  return searchParams;
}
