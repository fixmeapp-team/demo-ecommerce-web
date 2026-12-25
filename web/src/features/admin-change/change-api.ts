import { useQuery } from "@tanstack/react-query";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import { makePrivateKey } from "@/shared/api/private-data";
import { usePagedList } from "@/shared/api/use-paged-list";
import { makeChangeQuery, type ChangeFilter } from "./change-filter";

const ADMIN_LIMIT = 100;

export function useChangeList(changeFilter: ChangeFilter) {
  return usePagedList({
    queryKey: makePrivateKey(null, "admin-changes", changeFilter),
    fetchPage: (pageCursor, abortSignal) =>
      readAnswer(
        shopApi.GET("/v1/admin/changes", {
          params: {
            query: {
              ...makeChangeQuery(changeFilter),
              ...(pageCursor === undefined ? {} : { cursor: pageCursor }),
            },
          },
          signal: abortSignal,
        }),
      ),
    // Every action adds one, so an old copy is always wrong.
    staleTime: 0,
  });
}

/** Who can be chosen in the filter. */
export function useAdminItems() {
  return useQuery({
    queryKey: makePrivateKey(null, "admin-users", "list", "admins"),
    queryFn: ({ signal: abortSignal }) =>
      readAnswer(
        shopApi.GET("/v1/admin/users", {
          params: { query: { "filter[role]": "admin", sort: "first_name", limit: ADMIN_LIMIT } },
          signal: abortSignal,
        }),
      ),
    select: (userPage) => userPage.items,
  });
}
