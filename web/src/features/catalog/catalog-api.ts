import { queryOptions, useQueries, useQuery } from "@tanstack/react-query";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import { readEveryPage } from "@/shared/api/read-every-page";
import { usePagedList } from "@/shared/api/use-paged-list";
import { getCurrentMarket, listOpenMarkets } from "@/shared/market/current-market";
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

/** A product as a market offers it: the current one, unless another is given. */
export function makeProductQuery(productId: string, marketCode = getCurrentMarket().code) {
  return queryOptions({
    queryKey: ["catalog", "product", marketCode, productId],
    queryFn: ({ signal: abortSignal }) =>
      readAnswer(
        shopApi.GET("/v1/products/{product_id}", {
          params: {
            path: { product_id: productId },
            query: { include: "category" },
            header: { "X-Market": marketCode },
          },
          signal: abortSignal,
        }),
      ),
  });
}

export function useProductItem(productId: string) {
  return useQuery(makeProductQuery(productId));
}

/** The other markets that offer a product. Only whether they do: their prices are never kept here. */
export function useOfferingMarkets(productId: string) {
  const otherMarkets = listOpenMarkets().filter((market) => market.code !== getCurrentMarket().code);
  const marketQueries = useQueries({
    queries: otherMarkets.map((market) => ({
      queryKey: ["catalog", "offering-market", market.code, productId],
      queryFn: async ({ signal: abortSignal }: { signal: AbortSignal }) => {
        await readAnswer(
          shopApi.GET("/v1/products/{product_id}", {
            params: { path: { product_id: productId }, header: { "X-Market": market.code } },
            signal: abortSignal,
          }),
        );
        return true;
      },
    })),
  });
  return {
    offeringMarkets: otherMarkets.filter((_, marketIndex) => marketQueries[marketIndex]?.data === true),
    isLoading: marketQueries.some((marketQuery) => marketQuery.isPending),
  };
}
