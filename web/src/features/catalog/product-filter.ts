/** `sort` values of `GET /v1/products` that the shop offers. The first one is the default. */
export const PRODUCT_SORTS = ["-created_at", "price", "-price", "name"] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const MAX_SEARCH_LENGTH = 100;

/** What the visitor chose. It lives in the address: `/products?q=loa&min_price=100000&sort=price`. */
export type ProductFilter = {
  searchText: string;
  sortOrder: ProductSort;
  minPrice: number | undefined;
  maxPrice: number | undefined;
};

/** Reads an amount as people type it: `1.500.000`, `1,500,000` or `1500000`. */
export function readAmount(amountText: string | null): number | undefined {
  const digitText = (amountText ?? "").replaceAll(/[\s.,₫]/g, "");
  return /^\d{1,13}$/.test(digitText) ? Number(digitText) : undefined;
}

/** Wrong values, such as an edited address, count as not chosen. */
export function readProductFilter(searchParams: URLSearchParams): ProductFilter {
  const sortText = searchParams.get("sort");
  return {
    searchText: (searchParams.get("q") ?? "").trim().slice(0, MAX_SEARCH_LENGTH),
    sortOrder: PRODUCT_SORTS.find((sortOrder) => sortOrder === sortText) ?? PRODUCT_SORTS[0],
    minPrice: readAmount(searchParams.get("min_price")),
    maxPrice: readAmount(searchParams.get("max_price")),
  };
}

/** The address for a filter, without what is not chosen. */
export function writeProductFilter(productFilter: ProductFilter): URLSearchParams {
  const searchParams = new URLSearchParams();
  if (productFilter.searchText !== "") searchParams.set("q", productFilter.searchText);
  if (productFilter.sortOrder !== PRODUCT_SORTS[0]) searchParams.set("sort", productFilter.sortOrder);
  if (productFilter.minPrice !== undefined) searchParams.set("min_price", String(productFilter.minPrice));
  if (productFilter.maxPrice !== undefined) searchParams.set("max_price", String(productFilter.maxPrice));
  return searchParams;
}
