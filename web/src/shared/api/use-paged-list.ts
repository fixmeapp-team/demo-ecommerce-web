import { useInfiniteQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { hasProblemCode } from "./api-problem";

export type ListPage<ListItem> = {
  items: ListItem[];
  next_cursor: string | null;
  has_more: boolean;
  total_count?: number;
};

type PagedListOptions<ListItem> = {
  /** Must contain everything that `fetchPage` depends on. */
  queryKey: QueryKey;
  fetchPage: (pageCursor: string | undefined, abortSignal: AbortSignal) => Promise<ListPage<ListItem>>;
  isEnabled?: boolean;
  /** How long a copy is good enough, when the usual time is too long. */
  staleTime?: number;
};

/** A list of the API that grows page by page. */
export function usePagedList<ListItem extends { id: string }>(listOptions: PagedListOptions<ListItem>) {
  const { queryKey, fetchPage, isEnabled = true, staleTime } = listOptions;
  const queryClient = useQueryClient();
  const listQuery = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam: pageCursor, signal: abortSignal }) => fetchPage(pageCursor, abortSignal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => (lastPage.has_more ? (lastPage.next_cursor ?? undefined) : undefined),
    enabled: isEnabled,
    ...(staleTime === undefined ? {} : { staleTime }),
  });

  const loadMore = async () => {
    if (listQuery.isFetching) return;
    const { error: listError } = await listQuery.fetchNextPage({ cancelRefetch: false });
    if (hasProblemCode(listError, "invalid_cursor"))
      await queryClient.resetQueries({ queryKey, exact: true });
  };

  const listItems = listQuery.data?.pages.flatMap((listPage) => listPage.items);
  return {
    /** `undefined` until the first page is there. */
    items: listItems,
    totalCount: listQuery.data?.pages[0]?.total_count,
    listError: listQuery.error,
    hasMore: listQuery.hasNextPage,
    isLoadingMore: listQuery.isFetchingNextPage,
    loadMore,
    reloadList: () => void listQuery.refetch(),
  };
}
