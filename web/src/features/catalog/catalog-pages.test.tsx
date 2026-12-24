import { screen, waitFor, within } from "@testing-library/react";
import { delay, HttpResponse } from "msw";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { renderApp } from "@/shared/testing/render-app";
import { makeCategory, makeProduct, VIETNAM_MARKET } from "@/shared/testing/sample-shop";

const parentCategory = makeCategory({
  id: "parent",
  slug: "dien-tu",
  name: { vi: "Điện tử", en: "Electronics" },
});
const childCategory = makeCategory({ id: "child", parent_id: "parent", position: 1 });

const readQuery = (apiRequest: Request | undefined) =>
  Object.fromEntries(new URL(apiRequest?.url ?? "").searchParams);

beforeEach(() => {
  answerRequest("get", "/v1/categories", makeListPage(parentCategory, childCategory));
});

describe("the home page", () => {
  it("shows categories and the newest products", async () => {
    const productRequests = answerRequest("get", "/v1/products", makeListPage(makeProduct()));
    renderApp("/");
    expect(await screen.findByRole("link", { name: /Speaker/ })).toHaveAttribute(
      "href",
      "/products/product-1",
    );
    expect(await screen.findByRole("link", { name: "Audio" })).toHaveAttribute(
      "href",
      "/categories/am-thanh",
    );
    expect(readQuery(productRequests[0])).toEqual({ limit: "8", sort: "-created_at" });
  });

  it("offers to try again when the API cannot be reached", async () => {
    answerRequest("get", "/v1/products", () => HttpResponse.error());
    const { currentUser } = renderApp("/");
    const retryButton = await screen.findByRole("button", { name: "Try again" });
    answerRequest("get", "/v1/products", makeListPage(makeProduct()));
    await currentUser.click(retryButton);
    expect(await screen.findByRole("link", { name: /Speaker/ })).toBeVisible();
  });
});

describe("a category page", () => {
  it.each([
    ["am-thanh", "Audio", "child"],
    ["dien-tu", "Electronics", "parent,child"],
  ])("lists the products of %s", async (categorySlug, categoryName, expectedIds) => {
    const productRequests = answerRequest("get", "/v1/products", makeListPage(makeProduct()));
    renderApp(`/categories/${categorySlug}`);
    expect(await screen.findByRole("heading", { name: categoryName })).toBeVisible();
    expect(await screen.findByRole("link", { name: /Speaker/ })).toBeVisible();
    expect(readQuery(productRequests[0])["filter[category_id]"]).toBe(expectedIds);
  });

  it("says when there is no such category", async () => {
    renderApp("/categories/nope");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});

describe("search", () => {
  it("asks once after the typing pauses, and keeps the search in the address", async () => {
    const productRequests = answerRequest("get", "/v1/products", makeListPage(makeProduct()));
    const { currentUser, getPageAddress } = renderApp("/products?sort=price");
    await screen.findByRole("link", { name: /Speaker/ });
    await currentUser.type(screen.getByRole("searchbox"), "loa");
    expect(await screen.findByRole("heading", { name: "Results for “loa”" })).toBeVisible();
    await waitFor(() => expect(productRequests).toHaveLength(2));
    expect(readQuery(productRequests[1])).toEqual({ limit: "24", sort: "price", q: "loa" });
    expect(getPageAddress()).toBe("/products?q=loa&sort=price");
    expect(screen.getByRole("searchbox")).toHaveFocus();
  });

  it("opens the results from another page with Enter, but not for spaces", async () => {
    answerRequest("get", "/v1/products", makeListPage(makeProduct()));
    const { currentUser, getPageAddress } = renderApp("/");
    await currentUser.type(await screen.findByRole("searchbox"), "  {Enter}");
    expect(getPageAddress()).toBe("/");
    await currentUser.type(screen.getByRole("searchbox"), "loa{Enter}");
    expect(getPageAddress()).toBe("/products?q=loa");
  });

  it("stops at 100 characters", async () => {
    answerRequest("get", "/v1/products", makeListPage());
    const { currentUser } = renderApp("/products");
    await currentUser.click(await screen.findByRole("searchbox"));
    await currentUser.paste("a".repeat(101));
    expect(screen.getByRole("searchbox")).toHaveValue("a".repeat(100));
  });

  it("does not let a late answer replace a newer one", async () => {
    answerRequest("get", "/v1/products", async ({ request: apiRequest }) => {
      const isFirstSearch = readQuery(apiRequest as Request).q === "old";
      if (isFirstSearch) await delay(150);
      const shownName = isFirstSearch ? "Old result" : "New result";
      return HttpResponse.json(makeListPage(makeProduct({ name: shownName })));
    });
    const { goToAddress } = renderApp("/products?q=old");
    await screen.findByRole("heading", { name: "Results for “old”" });
    await goToAddress("/products?q=new");
    expect(await screen.findByRole("link", { name: /New result/ })).toBeVisible();
    await delay(200);
    expect(screen.queryByRole("link", { name: /Old result/ })).not.toBeInTheDocument();
  });

  it("offers to clear the filters when nothing is found", async () => {
    answerRequest("get", "/v1/products", makeListPage());
    const { currentUser, getPageAddress } = renderApp("/products?q=nope&min_price=5");
    await currentUser.click(await screen.findByRole("button", { name: "Clear the filters" }));
    expect(getPageAddress()).toBe("/products");
    await waitFor(() => expect(screen.getByRole("searchbox")).toHaveValue(""));
  });
});

describe("prices and sorting", () => {
  it("can be combined, and stay in the address", async () => {
    const productRequests = answerRequest("get", "/v1/products", makeListPage(makeProduct()));
    const { currentUser, getPageAddress } = renderApp("/products?q=loa");
    await currentUser.type(await screen.findByLabelText("Price from ($)"), "1,000.50");
    await currentUser.type(screen.getByLabelText("Price to ($)"), "2000");
    await currentUser.click(screen.getByRole("button", { name: "Apply" }));
    await currentUser.selectOptions(screen.getByLabelText("Sort by"), "Price: low to high");
    expect(getPageAddress()).toBe("/products?q=loa&sort=price&min_price=100050&max_price=200000");
    await waitFor(() =>
      expect(readQuery(productRequests.at(-1))).toEqual({
        limit: "24",
        q: "loa",
        sort: "price",
        "filter[price][gte]": "100050",
        "filter[price][lte]": "200000",
      }),
    );
  });

  it.each([
    ["500", "400", "Must not be lower than the first price"],
    ["19.999", "400", "Write an amount such as 19.99"],
  ])("explains a wrong range from %s to %s", async (minText, maxText, expectedError) => {
    answerRequest("get", "/v1/products", makeListPage());
    const { currentUser, getPageAddress } = renderApp("/products");
    await currentUser.type(await screen.findByLabelText("Price from ($)"), minText);
    await currentUser.type(screen.getByLabelText("Price to ($)"), maxText);
    await currentUser.click(screen.getByRole("button", { name: "Apply" }));
    expect(screen.getByText(expectedError)).toBeVisible();
    expect(getPageAddress()).toBe("/products");
  });

  it("adds the next page", async () => {
    answerRequest("get", "/v1/products", ({ request: apiRequest }) =>
      HttpResponse.json(
        readQuery(apiRequest as Request).cursor === "next"
          ? makeListPage(makeProduct({ id: "b", name: "Headphones" }))
          : { items: [makeProduct()], next_cursor: "next", has_more: true },
      ),
    );
    const { currentUser } = renderApp("/products");
    await currentUser.click(await screen.findByRole("button", { name: "Load more" }));
    expect(await screen.findByRole("link", { name: /Headphones/ })).toBeVisible();
    expect(screen.getByRole("link", { name: /Speaker/ })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });
});

describe("a product page", () => {
  it("shows the texts and the price of the market", async () => {
    const productRequests = answerRequest(
      "get",
      "/v1/products/:productId",
      makeProduct({ name: "Loa", description: "Loa nhỏ.", price: 125_000, currency: "VND" }),
    );
    renderApp("/products/product-1", VIETNAM_MARKET);
    expect(await screen.findByRole("heading", { name: "Loa" })).toBeVisible();
    expect(screen.getByText("Loa nhỏ.")).toBeVisible();
    expect(screen.getByText("Còn hàng")).toBeVisible();
    expect(screen.getByText(/^125\.000\s₫$/)).toBeVisible();
    expect(productRequests[0]?.headers.get("X-Market")).toBe("vn");
  });

  it("shows a product without description that is out of stock", async () => {
    answerRequest("get", "/v1/products/:productId", makeProduct({ description: null, is_in_stock: false }));
    renderApp("/products/product-1");
    expect(await screen.findByText("Out of stock")).toBeVisible();
  });

  it("explains that only another market offers it", async () => {
    answerRequest("get", "/v1/products/:productId", ({ request: apiRequest }) =>
      apiRequest.headers.get("X-Market") === "vn"
        ? HttpResponse.json(makeProduct({ name: "Loa", price: 125_000, currency: "VND" }))
        : makeProblem(404, "not_found"),
    );
    renderApp("/products/product-1");
    expect(await screen.findByRole("heading", { name: "Not offered here" })).toBeVisible();
    expect(screen.getByRole("link", { name: "See it in the shop “Việt Nam”" })).toHaveAttribute(
      "href",
      "/vn/products/product-1",
    );
    expect(within(screen.getByRole("main")).getByRole("link", { name: "All products" })).toHaveAttribute(
      "href",
      "/products",
    );
    expect(screen.queryByText(/125/)).not.toBeInTheDocument();
  });

  it("says when there is no such product", async () => {
    answerRequest("get", "/v1/products/:productId", () => makeProblem(404, "not_found"));
    renderApp("/products/nope");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});
