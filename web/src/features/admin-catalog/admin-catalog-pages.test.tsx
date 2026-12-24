import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse } from "msw";
import type { AdminProduct } from "@/shared/api/contract-models";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { renderApp } from "@/shared/testing/render-app";
import { makeAdminProduct, makeCategory, makeProduct } from "@/shared/testing/sample-shop";
import { startTestSession } from "@/shared/testing/start-test-session";

const PRODUCTS_PATH = "/v1/admin/products";
const PRODUCT_PATH = "/v1/admin/products/:productId";
const CATEGORY_PATH = "/v1/admin/categories/:categoryId";
type CurrentUser = ReturnType<typeof renderApp>["currentUser"];

const topCategory = makeCategory({ id: "category-1", slug: "audio", name: { vi: "Âm thanh", en: "Audio" } });
const childCategory = makeCategory({
  id: "category-2",
  slug: "loa",
  name: { vi: "Loa", en: "Speakers" },
  parent_id: "category-1",
});
const otherCategory = makeCategory({ id: "category-3", slug: "sach", name: { vi: "Sách", en: "Books" } });

const readQuery = (apiRequest: Request | undefined) =>
  Object.fromEntries(new URL(apiRequest?.url ?? "http://none").searchParams);

/** Plays one product: changes are kept, like in the API. */
function playAdminProduct(changedPart: Partial<AdminProduct> = {}) {
  const productState = { current: makeAdminProduct(changedPart) };
  answerRequest("get", PRODUCT_PATH, () => HttpResponse.json(productState.current));
  const changeRequests = answerRequest("patch", PRODUCT_PATH, async ({ request: apiRequest }) => {
    const changeBody = (await apiRequest.clone().json()) as Partial<AdminProduct>;
    const { current: oldProduct } = productState;
    productState.current = { ...oldProduct, ...changeBody, name: { ...oldProduct.name, ...changeBody.name } };
    return HttpResponse.json(productState.current);
  });
  return { productState, changeRequests };
}

async function typeInto(currentUser: CurrentUser, fieldLabel: RegExp | string, newText: string) {
  const fieldInput = await screen.findByLabelText(fieldLabel);
  await currentUser.clear(fieldInput);
  if (newText !== "") await currentUser.type(fieldInput, newText);
}

const pressSave = (currentUser: CurrentUser) =>
  currentUser.click(screen.getByRole("button", { name: "Save" }));

beforeEach(() => {
  startTestSession({ roles: ["admin"] });
  answerRequest("get", "/v1/categories", makeListPage(topCategory, childCategory, otherCategory));
  answerRequest("get", PRODUCTS_PATH, { ...makeListPage(makeAdminProduct()), total_count: 1 });
});

describe("the product list", () => {
  it("searches, filters and sorts together, and keeps it in the address", async () => {
    const listRequests = answerRequest(
      "get",
      PRODUCTS_PATH,
      makeListPage(makeAdminProduct({ is_active: false })),
    );
    const { currentUser, getPageAddress } = renderApp("/admin/products");
    await screen.findByRole("option", { name: "Audio › Speakers" });
    await currentUser.type(screen.getByRole("searchbox", { name: "Name or SKU" }), "loa{Enter}");
    await currentUser.selectOptions(screen.getByLabelText("Category"), "category-1");
    await currentUser.selectOptions(screen.getByLabelText("Status"), "false");
    await currentUser.selectOptions(screen.getByLabelText("Sort by"), "stock_quantity");
    expect(getPageAddress()).toBe(
      "/admin/products?q=loa&state=hidden&category=category-1&sort=stock_quantity",
    );
    await waitFor(() =>
      expect(readQuery(listRequests.at(-1))).toEqual({
        q: "loa",
        "filter[is_active]": "false",
        "filter[category_id]": "category-1,category-2",
        sort: "stock_quantity",
        include: "category",
        include_total: "true",
      }),
    );
    const productTable = within(await screen.findByRole("table"));
    expect(productTable.getByText("Hidden")).toBeVisible();
    expect(productTable.getByRole("link", { name: "Speaker" })).toHaveAttribute(
      "href",
      "/admin/products/product-1",
    );
  });

  it("offers to clear the filters when nothing matches", async () => {
    answerRequest("get", PRODUCTS_PATH, makeListPage());
    const { currentUser, getPageAddress } = renderApp("/admin/products?q=nothing");
    await currentUser.click(await screen.findByRole("button", { name: "Clear the filters" }));
    expect(getPageAddress()).toBe("/admin/products");
  });

  it.each(["/admin/products", "/admin/products/new", "/admin/categories"])(
    "keeps customers out of %s",
    async (path) => {
      startTestSession({ roles: ["customer"] });
      renderApp(path);
      expect(await screen.findByRole("heading", { name: /no access/i })).toBeVisible();
    },
  );

  it("asks visitors to sign in", async () => {
    localStorage.clear();
    const { getPageAddress } = renderApp("/admin/products");
    await waitFor(() => expect(getPageAddress()).toBe("/sign-in?return_to=%2Fadmin%2Fproducts"));
  });
});

describe("a new product", () => {
  async function fillRequired(currentUser: CurrentUser) {
    await screen.findByRole("option", { name: "Books" });
    await currentUser.selectOptions(screen.getByLabelText("Category"), "category-3");
    await typeInto(currentUser, "Name (Vietnamese)", "Sách mới");
    await typeInto(currentUser, "SKU", "BOK-9");
    await typeInto(currentUser, "Price", "120.000");
    await typeInto(currentUser, "Stock", "5");
  }

  it("is created with only the required fields, and shown", async () => {
    const createRequests = answerRequest("post", PRODUCTS_PATH, () => {
      const newProduct = makeAdminProduct({ id: "product-9", name: { vi: "Sách mới" } });
      answerRequest("get", PRODUCT_PATH, newProduct);
      return HttpResponse.json(newProduct, { status: 201 });
    });
    const { currentUser, getPageAddress } = renderApp("/admin/products/new");
    await fillRequired(currentUser);
    await pressSave(currentUser);
    expect(await screen.findByRole("heading", { name: "Sách mới" })).toBeVisible();
    expect(getPageAddress()).toBe("/admin/products/product-9");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await createRequests[0]?.json()).toEqual({
      category_id: "category-3",
      sku: "BOK-9",
      name: { vi: "Sách mới" },
      price: 120_000,
      currency: "VND",
      stock_quantity: 5,
      image_url: null,
      is_active: true,
    });
  });

  it("needs a Vietnamese name, a SKU, a category, a price and a stock", async () => {
    const createRequests = answerRequest("post", PRODUCTS_PATH, makeAdminProduct());
    const { currentUser } = renderApp("/admin/products/new");
    await screen.findByLabelText("SKU");
    await pressSave(currentUser);
    for (const fieldLabel of ["Name (Vietnamese)", "SKU", "Category", "Price", "Stock"]) {
      expect(screen.getByLabelText(fieldLabel)).toBeInvalid();
    }
    expect(createRequests).toHaveLength(0);
  });

  it.each([
    ["Price", ["-1", "1000000000001", "1.5"], ["0", "1000000000000"]],
    ["Stock", ["-1", "2147483648", "2.5"], ["0", "2147483647"]],
  ])("checks the number of the field %s", async (fieldLabel, wrongNumbers, rightNumbers) => {
    const { currentUser } = renderApp("/admin/products/new");
    await screen.findByLabelText("SKU");
    await pressSave(currentUser);
    for (const wrongNumber of wrongNumbers) {
      await typeInto(currentUser, fieldLabel, wrongNumber);
      expect(screen.getByLabelText(fieldLabel)).toBeInvalid();
    }
    for (const rightNumber of rightNumbers) {
      await typeInto(currentUser, fieldLabel, rightNumber);
      await waitFor(() => expect(screen.getByLabelText(fieldLabel)).toBeValid());
    }
  });

  it("shows at the field that the SKU is taken", async () => {
    answerRequest("post", PRODUCTS_PATH, () =>
      makeProblem(422, "validation_failed", { fieldCodes: { sku: "already_taken" } }),
    );
    const { currentUser } = renderApp("/admin/products/new");
    await fillRequired(currentUser);
    await pressSave(currentUser);
    await waitFor(() =>
      expect(screen.getByLabelText("SKU")).toHaveAccessibleDescription(/sku is already_taken/),
    );
  });

  it("shows a preview of the picture, and refuses what is no address", async () => {
    const { currentUser } = renderApp("/admin/products/new");
    await typeInto(currentUser, /^Address of the picture/, "javascript:alert(1)");
    expect(screen.getByRole("img", { name: "Preview of the picture" })).not.toHaveAttribute("src");
    await pressSave(currentUser);
    expect(screen.getByLabelText(/^Address of the picture/)).toBeInvalid();
    await typeInto(currentUser, /^Address of the picture/, "https://example.com/a.jpg");
    expect(screen.getByRole("img", { name: "Preview of the picture" })).toHaveAttribute(
      "src",
      "https://example.com/a.jpg",
    );
  });
});

describe("changing a product", () => {
  it("sends only what was changed", async () => {
    const { changeRequests, productState } = playAdminProduct();
    const { currentUser } = renderApp("/admin/products/product-1");
    await typeInto(currentUser, "Price", "1500000");
    productState.current = { ...productState.current, stock_quantity: 8 };
    await pressSave(currentUser);
    expect(await screen.findByText("Saved")).toBeVisible();
    expect(await changeRequests[0]?.json()).toEqual({ price: 1_500_000 });
    expect(screen.getByLabelText("Stock")).toHaveValue("8");
  });

  it("asks before it replaces a stock that changed meanwhile", async () => {
    const { changeRequests, productState } = playAdminProduct({ stock_quantity: 10 });
    const { currentUser } = renderApp("/admin/products/product-1");
    await typeInto(currentUser, "Stock", "30");
    productState.current = { ...productState.current, stock_quantity: 8 };
    await pressSave(currentUser);
    const stockDialog = within(await screen.findByRole("dialog"));
    expect(stockDialog.getByText(/It was 10 .* is 8 now. Set it to 30\?/)).toBeVisible();
    await currentUser.click(stockDialog.getByRole("button", { name: "Go back" }));
    expect(changeRequests).toHaveLength(0);
    expect(screen.getByLabelText("Stock")).toHaveAccessibleDescription("In stock now: 8");
    // The admin has seen the new number, so the next one counts.
    await typeInto(currentUser, "Stock", "28");
    await pressSave(currentUser);
    expect(await screen.findByText("Saved")).toBeVisible();
    expect(await changeRequests[0]?.json()).toEqual({ stock_quantity: 28 });
  });

  it("explains that a saved text cannot be removed", async () => {
    const { changeRequests } = playAdminProduct();
    const { currentUser } = renderApp("/admin/products/product-1");
    await typeInto(currentUser, /^Name \(English\)/, "");
    await typeInto(currentUser, /^Description \(Vietnamese\)/, "");
    await pressSave(currentUser);
    expect(screen.getAllByText("A saved text can be changed, but not removed")).toHaveLength(2);
    expect(changeRequests).toHaveLength(0);
  });

  it("wants a Vietnamese description next to an English one", async () => {
    playAdminProduct({ description: null });
    const { currentUser } = renderApp("/admin/products/product-1");
    await typeInto(currentUser, /^Description \(English\)/, "New");
    await pressSave(currentUser);
    expect(screen.getByText("Needed when there is an English text")).toBeVisible();
  });

  it("hides a product, and the list shows it", async () => {
    const { changeRequests } = playAdminProduct();
    const { currentUser } = renderApp("/admin/products/product-1");
    await currentUser.click(await screen.findByLabelText("Show in the shop"));
    await pressSave(currentUser);
    expect(await screen.findByText("Saved")).toBeVisible();
    expect(await changeRequests[0]?.json()).toEqual({ is_active: false });
  });

  it("deletes only after the question", async () => {
    playAdminProduct();
    const deleteRequests = answerRequest(
      "delete",
      PRODUCT_PATH,
      () => new HttpResponse(null, { status: 204 }),
    );
    const { currentUser, getPageAddress } = renderApp("/admin/products/product-1");
    await currentUser.click(await screen.findByRole("button", { name: "Delete" }));
    expect(within(screen.getByRole("dialog")).getByText(/its SKU stays taken/)).toBeVisible();
    await currentUser.click(screen.getByRole("button", { name: "Go back" }));
    expect(deleteRequests).toHaveLength(0);
    await currentUser.click(screen.getByRole("button", { name: "Delete" }));
    await currentUser.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("table")).toBeVisible();
    expect(getPageAddress()).toBe("/admin/products");
    expect(deleteRequests).toHaveLength(1);
  });

  it("asks before changes are lost", async () => {
    playAdminProduct();
    const { currentUser, getPageAddress } = renderApp("/admin/products/product-1");
    await typeInto(currentUser, "Price", "5");
    await currentUser.click(screen.getByRole("link", { name: "Products" }));
    await currentUser.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Go back" }));
    expect(getPageAddress()).toBe("/admin/products/product-1");
    expect(screen.getByLabelText("Price")).toHaveValue("5");
    await currentUser.click(screen.getByRole("link", { name: "Products" }));
    await currentUser.click(screen.getByRole("button", { name: "Leave the page" }));
    expect(await screen.findByRole("table")).toBeVisible();
  });

  it("says when the product does not exist", async () => {
    answerRequest("get", PRODUCT_PATH, () => makeProblem(404, "not_found"));
    renderApp("/admin/products/product-9");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});

describe("categories", () => {
  it("are listed with their children below them", async () => {
    renderApp("/admin/categories");
    const categoryTable = within(await screen.findByRole("table"));
    expect(categoryTable.getAllByRole("link").map((categoryLink) => categoryLink.textContent)).toEqual([
      "Audio",
      "Speakers",
      "Books",
    ]);
  });

  it("get a slug from the Vietnamese name, until it is written by hand", async () => {
    const createRequests = answerRequest("post", "/v1/admin/categories", () =>
      HttpResponse.json(topCategory, { status: 201 }),
    );
    const { currentUser, getPageAddress } = renderApp("/admin/categories/new");
    await typeInto(currentUser, "Name (Vietnamese)", "Điện thoại");
    expect(screen.getByLabelText("Slug")).toHaveValue("dien-thoai");
    await typeInto(currentUser, "Slug", "phones");
    await currentUser.type(screen.getByLabelText("Name (Vietnamese)"), " mới");
    expect(screen.getByLabelText("Slug")).toHaveValue("phones");
    await currentUser.selectOptions(screen.getByLabelText("Belongs to"), "category-3");
    await pressSave(currentUser);
    expect(await screen.findByRole("table")).toBeVisible();
    expect(getPageAddress()).toBe("/admin/categories");
    expect(await createRequests[0]?.json()).toEqual({
      slug: "phones",
      name: { vi: "Điện thoại mới" },
      parent_id: "category-3",
      position: 0,
    });
  });

  it("offer only top categories as parents, and none to a category with children", async () => {
    const { unmount } = renderApp("/admin/categories/category-3");
    const listParents = () =>
      within(screen.getByLabelText("Belongs to"))
        .getAllByRole("option")
        .map((parentOption) => parentOption.textContent);
    await screen.findByLabelText("Belongs to");
    expect(listParents()).toEqual(["Nothing: it is a top category", "Audio"]);
    unmount();
    renderApp("/admin/categories/category-1");
    await screen.findByLabelText("Belongs to");
    expect(listParents()).toEqual(["Nothing: it is a top category"]);
  });

  it("send only what was changed", async () => {
    const changeRequests = answerRequest("patch", CATEGORY_PATH, topCategory);
    const { currentUser } = renderApp("/admin/categories/category-1");
    await typeInto(currentUser, "Position", "7");
    await pressSave(currentUser);
    expect(await screen.findByRole("table")).toBeVisible();
    expect(await changeRequests[0]?.json()).toEqual({ position: 7 });
  });

  it("explain why one in use cannot be deleted", async () => {
    answerRequest("delete", CATEGORY_PATH, () => makeProblem(409, "invalid_state"));
    const { currentUser } = renderApp("/admin/categories/category-1");
    await currentUser.click(await screen.findByRole("button", { name: "Delete" }));
    await currentUser.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText(/still has products or categories in it/)).toBeVisible();
  });
});

it("shows a new price in the shop at once", async () => {
  answerRequest("get", "/v1/products/:productId", makeProduct());
  playAdminProduct();
  const { currentUser, goToAddress } = renderApp("/products/product-1");
  expect(await screen.findByText(/1,990,000/)).toBeVisible();
  await waitFor(() => goToAddress("/admin/products/product-1"));
  await typeInto(currentUser, "Price", "5000");
  answerRequest("get", "/v1/products/:productId", makeProduct({ price: 5000 }));
  await pressSave(currentUser);
  await screen.findByText("Saved");
  await waitFor(() => goToAddress("/products/product-1"));
  expect(await screen.findByText(/5,000/)).toBeVisible();
});
