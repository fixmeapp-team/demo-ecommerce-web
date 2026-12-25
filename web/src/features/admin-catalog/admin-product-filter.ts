import type { Market } from "@/shared/api/contract-models";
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
/** Names and prices exist only in a market. */
const MARKET_SORTS: readonly AdminProductSort[] = ["name", "price", "-price"];

export const listProductSorts = (marketCode: string | undefined) =>
  ADMIN_PRODUCT_SORTS.filter((sortOrder) => marketCode !== undefined || !MARKET_SORTS.includes(sortOrder));

export type AdminProductSort = (typeof ADMIN_PRODUCT_SORTS)[number];

/** It lives in the address: `/products?q=loa&market=intl&state=hidden&category=…&sort=price`. */
export type AdminProductFilter = {
  searchText: string;
  /** The market that `isOffered`, names and prices are about. */
  marketCode: string | undefined;
  /** Whether shoppers in that market see the product. */
  isOffered: boolean | undefined;
  categoryId: string;
  sortOrder: AdminProductSort;
};

const findOfferState = (stateText: string | null) =>
  stateText === "shown" ? true : stateText === "hidden" ? false : undefined;

/** Wrong values, such as an edited address, count as not chosen. */
export function readAdminProductFilter(
  searchParams: URLSearchParams,
  marketItems: Market[],
): AdminProductFilter {
  const marketCode = marketItems.find((market) => market.code === searchParams.get("market"))?.code;
  const stateText = searchParams.get("state");
  const sortText = searchParams.get("sort");
  return {
    searchText: (searchParams.get("q") ?? "").trim().slice(0, MAX_SEARCH_LENGTH),
    marketCode,
    isOffered: marketCode === undefined ? undefined : findOfferState(stateText),
    categoryId: searchParams.get("category") ?? "",
    sortOrder:
      listProductSorts(marketCode).find((sortOrder) => sortOrder === sortText) ?? ADMIN_PRODUCT_SORTS[0],
  };
}

export function writeAdminProductFilter(productFilter: AdminProductFilter): URLSearchParams {
  const { searchText, marketCode, isOffered, categoryId, sortOrder } = productFilter;
  const searchParams = new URLSearchParams();
  if (searchText !== "") searchParams.set("q", searchText);
  if (marketCode !== undefined) searchParams.set("market", marketCode);
  if (isOffered !== undefined) searchParams.set("state", isOffered ? "shown" : "hidden");
  if (categoryId !== "") searchParams.set("category", categoryId);
  if (sortOrder !== ADMIN_PRODUCT_SORTS[0] && listProductSorts(marketCode).includes(sortOrder)) {
    searchParams.set("sort", sortOrder);
  }
  return searchParams;
}
