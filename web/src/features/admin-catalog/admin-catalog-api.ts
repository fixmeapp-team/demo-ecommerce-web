import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import type {
  CreateCategoryRequest,
  CreateProductRequest,
  UpdateCategoryRequest,
  SaveListingRequest,
  UpdateProductRequest,
} from "@/shared/api/contract-models";
import { makePrivateKey, useAccessToken } from "@/shared/api/private-data";
import { usePagedList } from "@/shared/api/use-paged-list";
import type { AdminProductFilter } from "./admin-product-filter";

type AdminProductListOptions = AdminProductFilter & { categoryIds: string[] | undefined };

export function useAdminProductList({ categoryIds, ...productFilter }: AdminProductListOptions) {
  const { searchText, marketCode, isOffered, sortOrder } = productFilter;
  const currentToken = useAccessToken();
  return usePagedList({
    queryKey: makePrivateKey(currentToken, "admin-products", "list", productFilter, categoryIds),
    fetchPage: (pageCursor, abortSignal) =>
      readAnswer(
        shopApi.GET("/v1/admin/products", {
          params: {
            query: {
              sort: sortOrder,
              include: "category",
              include_total: true,
              ...(pageCursor === undefined ? {} : { cursor: pageCursor }),
              ...(marketCode === undefined ? {} : { market: marketCode }),
              ...(searchText === "" ? {} : { q: searchText }),
              ...(isOffered === undefined ? {} : { "filter[is_offered]": isOffered }),
              ...(categoryIds === undefined ? {} : { "filter[category_id]": categoryIds.join(",") }),
            },
          },
          signal: abortSignal,
        }),
      ),
  });
}

export function readAdminProduct(productId: string, abortSignal?: AbortSignal) {
  return readAnswer(
    shopApi.GET("/v1/admin/products/{product_id}", {
      params: { path: { product_id: productId } },
      ...(abortSignal === undefined ? {} : { signal: abortSignal }),
    }),
  );
}

export function useAdminProduct(productId: string) {
  const currentToken = useAccessToken();
  return useQuery({
    queryKey: makePrivateKey(currentToken, "admin-products", "one", productId),
    queryFn: ({ signal: abortSignal }) => readAdminProduct(productId, abortSignal),
    // A form must never start from an old copy.
    gcTime: 0,
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export const createProduct = (createBody: CreateProductRequest) =>
  readAnswer(shopApi.POST("/v1/admin/products", { body: createBody }));

export const updateProduct = (productId: string, changeBody: UpdateProductRequest) =>
  readAnswer(
    shopApi.PATCH("/v1/admin/products/{product_id}", {
      params: { path: { product_id: productId } },
      body: changeBody,
    }),
  );

export const saveListing = (productId: string, marketCode: string, listingBody: SaveListingRequest) =>
  readAnswer(
    shopApi.PUT("/v1/admin/products/{product_id}/listings/{market_code}", {
      params: { path: { product_id: productId, market_code: marketCode } },
      body: listingBody,
    }),
  );

/** The answers of the ones that delete have no body, so there is nothing to read. */
export async function removeListing(productId: string, marketCode: string): Promise<void> {
  await shopApi.DELETE("/v1/admin/products/{product_id}/listings/{market_code}", {
    params: { path: { product_id: productId, market_code: marketCode } },
  });
}

export async function deleteProduct(productId: string): Promise<void> {
  await shopApi.DELETE("/v1/admin/products/{product_id}", { params: { path: { product_id: productId } } });
}

export const createCategory = (createBody: CreateCategoryRequest) =>
  readAnswer(shopApi.POST("/v1/admin/categories", { body: createBody }));

export const updateCategory = (categoryId: string, changeBody: UpdateCategoryRequest) =>
  readAnswer(
    shopApi.PATCH("/v1/admin/categories/{category_id}", {
      params: { path: { category_id: categoryId } },
      body: changeBody,
    }),
  );

export async function deleteCategory(categoryId: string): Promise<void> {
  await shopApi.DELETE("/v1/admin/categories/{category_id}", {
    params: { path: { category_id: categoryId } },
  });
}

/** After a change: the lists are read again. */
export function useReloadCatalog() {
  const queryClient = useQueryClient();
  const currentToken = useAccessToken();
  return useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: makePrivateKey(currentToken, "admin-products", "list") }),
      queryClient.invalidateQueries({ queryKey: makePrivateKey(currentToken, "admin-categories") }),
    ]);
  }, [currentToken, queryClient]);
}
