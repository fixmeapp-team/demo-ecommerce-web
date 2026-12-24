import type { ListPage } from "./use-paged-list";

/** For short lists that are needed as a whole, such as the categories of a menu. */
export async function readEveryPage<ListItem>(
  fetchPage: (cursorQuery: { cursor?: string }) => Promise<ListPage<ListItem>>,
): Promise<ListItem[]> {
  const allItems: ListItem[] = [];
  let cursorQuery: { cursor?: string } | undefined = {};
  while (cursorQuery !== undefined) {
    const { items: pageItems, has_more: hasMore, next_cursor: nextCursor } = await fetchPage(cursorQuery);
    allItems.push(...pageItems);
    cursorQuery = hasMore && nextCursor !== null ? { cursor: nextCursor } : undefined;
  }
  return allItems;
}
