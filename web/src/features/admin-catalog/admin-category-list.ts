import { useQuery } from "@tanstack/react-query";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import { makePrivateKey, useAccessToken } from "@/shared/api/private-data";
import { readEveryPage } from "@/shared/api/read-every-page";

/** Every category. The list of the shop leaves out those without a name in the market's language. */
export function useAdminCategoryList() {
  const currentToken = useAccessToken();
  return useQuery({
    queryKey: makePrivateKey(currentToken, "admin-categories"),
    queryFn: ({ signal: abortSignal }) =>
      readEveryPage((cursorQuery) =>
        readAnswer(
          shopApi.GET("/v1/admin/categories", {
            params: { query: { limit: 100, ...cursorQuery } },
            signal: abortSignal,
          }),
        ),
      ),
  });
}
