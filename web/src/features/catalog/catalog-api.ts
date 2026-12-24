import { queryOptions, useQuery } from "@tanstack/react-query";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import { readEveryPage } from "@/shared/api/read-every-page";
import { usePagedList } from "@/shared/api/use-paged-list";
import type { ProductFilter } from "./product-filter";

/** Every category: the menu and the category pages need them all. */
export function useCategoryList() {
  return useQuery({
    queryKey: ["catalog", "categories"],
    queryFn: ({ signal: abortSignal }) =>
      readEveryPage((cursorQuery) =>
        readAnswer(
          shopApi.GET("/v1/categories", {
            params: { query: { limit: 100, ...cursorQuery } },
            signal: abortSignal,
          }),
        ),
      ),
  });
}

type ProductListOptions = ProductFilter & {
  /** Only products in these categories. */
  categoryIds?: string[];
  pageSize?: number;
};

export function useProductList(listOptions: ProductListOptions) {
  const { searchText, sortOrder, minPrice, maxPrice, categoryIds, pageSize = 24 } = listOptions;
  return usePagedList({
    queryKey: ["catalog", "products", listOptions],
    fetchPage: (pageCursor, abortSignal) =>
      readAnswer(
        shopApi.GET("/v1/products", {
          params: {
            query: {
              limit: pageSize,
              sort: sortOrder,
              ...(pageCursor === undefined ? {} : { cursor: pageCursor }),
              ...(searchText === "" ? {} : { q: searchText }),
              ...(minPrice === undefined ? {} : { "filter[price][gte]": minPrice }),
              ...(maxPrice === undefined ? {} : { "filter[price][lte]": maxPrice }),
              ...(categoryIds === undefined ? {} : { "filter[category_id]": categoryIds.join(",") }),
            },
          },
          signal: abortSignal,
        }),
      ),
  });
}

export function makeProductQuery(productId: string) {
  return queryOptions({
    queryKey: ["catalog", "product", productId],
    queryFn: ({ signal: abortSignal }) =>
      readAnswer(
        shopApi.GET("/v1/products/{product_id}", {
          params: { path: { product_id: productId }, query: { include: "category" } },
          signal: abortSignal,
        }),
      ),
  });
}

export function useProductItem(productId: string) {
  return useQuery(makeProductQuery(productId));
}
