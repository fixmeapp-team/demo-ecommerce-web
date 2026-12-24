import { readProductFilter, writeProductFilter } from "./product-filter";

describe("the filter in the address", () => {
  it.each(["", "q=loa&sort=-price&min_price=100&max_price=200", "min_price=0"])(
    "reads back %j",
    (addressQuery) => {
      const productFilter = readProductFilter(new URLSearchParams(addressQuery));
      expect(writeProductFilter(productFilter).toString()).toBe(addressQuery);
    },
  );

  it("ignores wrong values and cuts a search that is too long", () => {
    const wrongParams = new URLSearchParams({
      q: ` ${"a".repeat(101)}`,
      sort: "colour",
      min_price: "-5",
      max_price: "19.99",
    });
    expect(readProductFilter(wrongParams)).toEqual({
      searchText: "a".repeat(100),
      sortOrder: "-created_at",
      minPrice: undefined,
      maxPrice: undefined,
    });
  });
});
