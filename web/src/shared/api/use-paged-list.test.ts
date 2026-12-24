import { act, waitFor } from "@testing-library/react";
import { useMutation } from "@tanstack/react-query";
import { renderHookWithQuery } from "@/shared/testing/render-hook-with-query";
import { ApiProblem } from "./api-problem";
import { usePagedList, type ListPage } from "./use-paged-list";

type SampleItem = { id: string };
const firstPage: ListPage<SampleItem> = {
  items: [{ id: "a" }, { id: "b" }],
  next_cursor: "page-2",
  has_more: true,
};
const lastPage: ListPage<SampleItem> = { items: [{ id: "c" }], next_cursor: null, has_more: false };

function renderSampleList(fetchPage: (pageCursor: string | undefined) => Promise<ListPage<SampleItem>>) {
  return renderHookWithQuery(() => usePagedList({ queryKey: ["sample"], fetchPage })).result;
}

describe("usePagedList", () => {
  it("adds the next page in order, then has no more", async () => {
    const listResult = renderSampleList(async (pageCursor) =>
      pageCursor === "page-2" ? lastPage : firstPage,
    );
    await waitFor(() => expect(listResult.current.hasMore).toBe(true));
    await act(() => listResult.current.loadMore());
    await waitFor(() =>
      expect(listResult.current.items?.map((sampleItem) => sampleItem.id)).toEqual(["a", "b", "c"]),
    );
    expect(listResult.current.hasMore).toBe(false);
  });

  it("asks once when the button is clicked twice", async () => {
    const fetchPage = vi.fn(async (pageCursor: string | undefined) => (pageCursor ? lastPage : firstPage));
    const listResult = renderSampleList(fetchPage);
    await waitFor(() => expect(listResult.current.hasMore).toBe(true));
    await act(async () => {
      await Promise.all([listResult.current.loadMore(), listResult.current.loadMore()]);
    });
    await waitFor(() => expect(listResult.current.items).toHaveLength(3));
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it("starts again from the first page when the cursor no longer works", async () => {
    const fetchPage = vi.fn(async (pageCursor: string | undefined) => {
      if (pageCursor === undefined) return firstPage;
      throw new ApiProblem({ statusCode: 400, problemCode: "invalid_cursor" });
    });
    const listResult = renderSampleList(fetchPage);
    await waitFor(() => expect(listResult.current.hasMore).toBe(true));
    await act(() => listResult.current.loadMore());
    await waitFor(() => expect(listResult.current.listError).toBeNull());
    expect(fetchPage.mock.calls.map(([pageCursor]) => pageCursor)).toEqual([undefined, "page-2", undefined]);
  });

  it("repeats reading after a temporary failure, but not after a refusal", async () => {
    const failingFetch = vi.fn(async () => {
      throw new ApiProblem({ statusCode: 503, problemCode: "service_unavailable" });
    });
    const failingResult = renderSampleList(failingFetch);
    await waitFor(() => expect(failingResult.current.listError).not.toBeNull());
    expect(failingFetch).toHaveBeenCalledTimes(3);

    const refusedFetch = vi.fn(async () => {
      throw new ApiProblem({ statusCode: 400, problemCode: "bad_request" });
    });
    const refusedResult = renderSampleList(refusedFetch);
    await waitFor(() => expect(refusedResult.current.listError).not.toBeNull());
    expect(refusedFetch).toHaveBeenCalledTimes(1);
  });

  it("never repeats writing", async () => {
    const sendWrite = vi.fn(async () => {
      throw new ApiProblem({ statusCode: 503, problemCode: "service_unavailable" });
    });
    const { result: writeResult } = renderHookWithQuery(() => useMutation({ mutationFn: sendWrite }));
    act(() => writeResult.current.mutate());
    await waitFor(() => expect(writeResult.current.isError).toBe(true));
    expect(sendWrite).toHaveBeenCalledTimes(1);
  });
});
