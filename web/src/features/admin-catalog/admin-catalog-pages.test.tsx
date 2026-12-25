import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse } from "msw";
import type { AdminProduct, Market, ProductListing } from "@/shared/api/contract-models";
import { defaultLanguage } from "@/shared/language/language-code";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { renderAdminApp, startAdminTestSession } from "@/shared/testing/render-admin-app";
import { makeAdminProduct, makeCategory, makeListing, ADMIN_MARKETS } from "@/shared/testing/sample-shop";

const PRODUCTS_PATH = "/v1/admin/products";
const PRODUCT_PATH = "/v1/admin/products/:productId";
const LISTING_PATH = "/v1/admin/products/:productId/listings/:marketCode";
const CATEGORY_PATH = "/v1/admin/categories/:categoryId";
type CurrentUser = ReturnType<typeof renderAdminApp>["currentUser"];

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
    productState.current = { ...productState.current, ...changeBody };
    return HttpResponse.json(productState.current);
  });
  const keepListing = (marketCode: unknown, ...newListings: ProductListing[]) => {
    const otherListings = productState.current.listings.filter(
      (productListing) => productListing.market_code !== marketCode,
    );
    productState.current = { ...productState.current, listings: [...otherListings, ...newListings] };
  };
  const listingRequests = answerRequest("put", LISTING_PATH, async ({ request: apiRequest, params }) => {
    const savedListing = makeListing({
      ...((await apiRequest.clone().json()) as Partial<ProductListing>),
      market_code: String(params.marketCode),
    });
    keepListing(params.marketCode, savedListing);
    return HttpResponse.json(savedListing);
  });
  const removeRequests = answerRequest("delete", LISTING_PATH, ({ params }) => {
    keepListing(params.marketCode);
    return new HttpResponse(null, { status: 204 });
  });
  return { productState, changeRequests, listingRequests, removeRequests };
}

const abroadListing = makeListing({ market_code: "intl", name: "Speaker", price: 1999, currency: "USD" });
const DETAILS = "Details for every market";

/** One part of the product page. */
const findPart = async (partTitle: string) => within(await screen.findByRole("region", { name: partTitle }));

type PartQueries = Awaited<ReturnType<typeof findPart>>;

async function typeIntoPart(
  currentUser: CurrentUser,
  productPart: PartQueries,
  fieldLabel: RegExp | string,
  newText: string,
) {
  const fieldInput = productPart.getByLabelText(fieldLabel);
  await currentUser.clear(fieldInput);
  if (newText !== "") await currentUser.type(fieldInput, newText);
}

const savePart = (currentUser: CurrentUser, partTitle: string) =>
  currentUser.click(screen.getByRole("button", { name: `Save: ${partTitle}` }));

async function typeInto(currentUser: CurrentUser, fieldLabel: RegExp | string, newText: string) {
  const fieldInput = await screen.findByLabelText(fieldLabel);
  await currentUser.clear(fieldInput);
  if (newText !== "") await currentUser.type(fieldInput, newText);
}

const pressSave = (currentUser: CurrentUser) =>
  currentUser.click(screen.getByRole("button", { name: "Save" }));

beforeEach(() => {
  startAdminTestSession();
  answerRequest("get", "/v1/admin/categories", makeListPage(topCategory, childCategory, otherCategory));
  answerRequest("get", PRODUCTS_PATH, { ...makeListPage(makeAdminProduct()), total_count: 1 });
});

describe("the product list", () => {
  it("searches, filters and sorts together, and keeps it in the address", async () => {
    const listRequests = answerRequest("get", PRODUCTS_PATH, makeListPage(makeAdminProduct()));
    const { currentUser, getPageAddress } = renderAdminApp("/products");
    await screen.findByRole("option", { name: "Audio › Speakers" });
    await currentUser.type(screen.getByRole("searchbox", { name: "Name or SKU" }), "loa{Enter}");
    await currentUser.selectOptions(screen.getByLabelText("Category"), "category-1");
    await currentUser.selectOptions(screen.getByLabelText("Market"), "International");
    await currentUser.selectOptions(screen.getByLabelText("Status"), "Not in the shop");
    await currentUser.selectOptions(screen.getByLabelText("Sort by"), "price");
    expect(getPageAddress()).toBe("/products?q=loa&market=intl&state=hidden&category=category-1&sort=price");
    await waitFor(() =>
      expect(readQuery(listRequests.at(-1))).toEqual({
        q: "loa",
        market: "intl",
        "filter[is_offered]": "false",
        "filter[category_id]": "category-1,category-2",
        sort: "price",
        include: "category",
        include_total: "true",
      }),
    );
  });

  it("shows what a market sells as soon as it is chosen, and forgets its sorting without it", async () => {
    const listRequests = answerRequest("get", PRODUCTS_PATH, makeListPage(makeAdminProduct()));
    const { currentUser, getPageAddress } = renderAdminApp("/products?sort=price");
    const marketField = await screen.findByLabelText("Market");
    expect(screen.queryByRole("option", { name: /^Price/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Status")).not.toBeInTheDocument();
    await waitFor(() => expect(readQuery(listRequests.at(-1))).toMatchObject({ sort: "-created_at" }));
    await currentUser.selectOptions(marketField, "Việt Nam");
    expect(getPageAddress()).toBe("/products?market=vn&state=shown");
    await currentUser.selectOptions(screen.getByLabelText("Sort by"), "name");
    await currentUser.selectOptions(marketField, "All markets");
    expect(getPageAddress()).toBe("/products");
  });

  it("shows both prices, and where a product is hidden or not sold", async () => {
    answerRequest(
      "get",
      PRODUCTS_PATH,
      makeListPage(
        makeAdminProduct({ listings: [makeListing({ is_active: false }), abroadListing] }),
        makeAdminProduct({ id: "product-2", listings: [{ ...abroadListing, name: "Gift" }] }),
      ),
    );
    renderAdminApp("/products");
    const findRow = async (productName: string) =>
      (await screen.findByRole("link", { name: productName })).closest("tr");
    const firstRow = await findRow("Loa");
    expect(firstRow).toHaveTextContent(/₫1,990,000Hidden\$19\.99/);
    expect(await findRow("Gift")).toHaveTextContent(/Not sold\$19\.99/);
    expect(screen.getAllByRole("columnheader").map((columnHeader) => columnHeader.textContent)).toEqual([
      "Product",
      "SKU",
      "Category",
      "Việt Nam",
      "International",
      "Stock",
    ]);
  });

  it("offers to clear the filters when nothing matches", async () => {
    answerRequest("get", PRODUCTS_PATH, makeListPage());
    const { currentUser, getPageAddress } = renderAdminApp("/products?q=nothing");
    await currentUser.click(await screen.findByRole("button", { name: "Clear the filters" }));
    expect(getPageAddress()).toBe("/products");
  });
});

describe("a new product", () => {
  const pressCreate = (currentUser: CurrentUser) =>
    currentUser.click(screen.getByRole("button", { name: "Create the product" }));

  async function fillDetails(currentUser: CurrentUser) {
    await screen.findByRole("option", { name: "Books" });
    await currentUser.selectOptions(screen.getByLabelText("Category"), "category-3");
    await typeInto(currentUser, "SKU", "BOK-9");
    await typeInto(currentUser, "Stock", "5");
  }

  /** Only abroad: the first market of the page is left out. */
  async function fillRequired(currentUser: CurrentUser) {
    await fillDetails(currentUser);
    await currentUser.click(screen.getByLabelText("Sell in International"));
    await typeInto(currentUser, "Name", "New book");
    await typeInto(currentUser, /^Price in USD/, "19.99");
  }

  it("is created in one market only, and shown", async () => {
    const createRequests = answerRequest("post", PRODUCTS_PATH, () => {
      const newProduct = makeAdminProduct({
        id: "product-9",
        listings: [{ ...abroadListing, name: "New book" }],
      });
      answerRequest("get", PRODUCT_PATH, newProduct);
      return HttpResponse.json(newProduct, { status: 201 });
    });
    const { currentUser, getPageAddress } = renderAdminApp("/products/new");
    await fillRequired(currentUser);
    await pressCreate(currentUser);
    expect(await screen.findByRole("heading", { name: "New book" })).toBeVisible();
    expect(getPageAddress()).toBe("/products/product-9");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await createRequests[0]?.json()).toEqual({
      category_id: "category-3",
      sku: "BOK-9",
      stock_quantity: 5,
      image_url: null,
      listings: [
        {
          market_code: "intl",
          name: "New book",
          description: null,
          price: 1999,
          currency: "USD",
          is_active: true,
        },
      ],
    });
  });

  it("needs a SKU, a category, a stock and a market", async () => {
    const createRequests = answerRequest("post", PRODUCTS_PATH, makeAdminProduct());
    const { currentUser } = renderAdminApp("/products/new");
    await screen.findByLabelText("SKU");
    await pressCreate(currentUser);
    for (const fieldLabel of ["SKU", "Category", "Stock"]) {
      expect(screen.getByLabelText(fieldLabel)).toBeInvalid();
    }
    await currentUser.click(screen.getByLabelText("Sell in International"));
    await pressCreate(currentUser);
    for (const fieldLabel of ["Name", /^Price in USD/]) {
      expect(screen.getByLabelText(fieldLabel)).toBeInvalid();
    }
    // What was wrong in a market that is not chosen any more does not matter.
    await currentUser.click(screen.getByLabelText("Sell in International"));
    await fillDetails(currentUser);
    await pressCreate(currentUser);
    expect(await screen.findByText("Choose at least one market to sell in")).toBeVisible();
    expect(createRequests).toHaveLength(0);
  });

  it("checks the number of the stock", async () => {
    const { currentUser } = renderAdminApp("/products/new");
    await screen.findByLabelText("SKU");
    await pressCreate(currentUser);
    for (const wrongNumber of ["-1", "2147483648", "2.5"]) {
      await typeInto(currentUser, "Stock", wrongNumber);
      expect(screen.getByLabelText("Stock")).toBeInvalid();
    }
    for (const rightNumber of ["0", "2147483647"]) {
      await typeInto(currentUser, "Stock", rightNumber);
      await waitFor(() => expect(screen.getByLabelText("Stock")).toBeValid());
    }
  });

  it("says a price back in its currency, and shows how to write it", async () => {
    const { currentUser } = renderAdminApp("/products/new");
    await fillRequired(currentUser);
    const priceField = screen.getByLabelText("Price in USD ($)");
    expect(priceField).toHaveAccessibleDescription("Customers pay $19.99");
    await typeInto(currentUser, "Price in USD ($)", "19.999");
    await pressCreate(currentUser);
    expect(priceField).toHaveAccessibleDescription(
      "Written like 19.99 Not a price here. Write it like 19.99.",
    );
    await currentUser.click(screen.getByLabelText("Sell in Việt Nam"));
    await typeInto(currentUser, "Price in VND (₫)", "125.000");
    expect(screen.getByLabelText("Price in VND (₫)")).toHaveAccessibleDescription(
      /Customers pay 125\.000\s₫/,
    );
  });

  it("shows at their fields what the API refuses", async () => {
    // The API counts the markets that it got: International is the first one of them.
    const fieldCodes = { sku: "already_taken", "listings.0.price": "out_of_range" };
    answerRequest("post", PRODUCTS_PATH, () => makeProblem(422, "validation_failed", { fieldCodes }));
    const { currentUser } = renderAdminApp("/products/new");
    await fillRequired(currentUser);
    await pressCreate(currentUser);
    await waitFor(() =>
      expect(screen.getByLabelText("SKU")).toHaveAccessibleDescription(/sku is already_taken/),
    );
    expect(screen.getByLabelText(/^Price in USD/)).toHaveAccessibleDescription(
      /listings\.0\.price is out_of_range/,
    );
  });

  it("shows a preview of the picture, and refuses what is no address", async () => {
    const { currentUser } = renderAdminApp("/products/new");
    await typeInto(currentUser, /^Address of the picture/, "javascript:alert(1)");
    expect(screen.getByRole("img", { name: "Preview of the picture" })).not.toHaveAttribute("src");
    await pressCreate(currentUser);
    expect(screen.getByLabelText(/^Address of the picture/)).toBeInvalid();
    await typeInto(currentUser, /^Address of the picture/, "https://example.com/a.jpg");
    expect(screen.getByRole("img", { name: "Preview of the picture" })).toHaveAttribute(
      "src",
      "https://example.com/a.jpg",
    );
  });

  it("has a part for every market that the shop has", async () => {
    const euroMarket = {
      code: "eu",
      name: "Europa",
      locale: "de-DE",
      currency: "EUR",
      country_code: null,
      is_default: false,
      is_active: true,
    } as unknown as Market;
    answerRequest("get", "/v1/admin/markets", { items: [...ADMIN_MARKETS, euroMarket] });
    const { currentUser } = renderAdminApp("/products/new");
    const europePart = await findPart("Europa");
    await currentUser.click(europePart.getByLabelText("Sell in Europa"));
    await typeIntoPart(currentUser, europePart, "Price in EUR (€)", "19.99");
    expect(europePart.getByLabelText("Price in EUR (€)")).toHaveAccessibleDescription("Customers pay €19.99");
    expect(screen.getAllByLabelText(/^Sell in/)).toHaveLength(3);
  });
});

describe("changing a product", () => {
  it("saves one market on its own, although another one has a mistake", async () => {
    const { changeRequests, listingRequests } = playAdminProduct({
      listings: [makeListing(), abroadListing],
    });
    const { currentUser } = renderAdminApp("/products/product-1");
    const vietnamPart = await findPart("Việt Nam");
    const worldPart = await findPart("International");
    await typeIntoPart(currentUser, vietnamPart, "Name", "");
    await typeIntoPart(currentUser, worldPart, /^Price/, "24.50");
    expect(worldPart.getByText("Not saved yet")).toBeVisible();
    await savePart(currentUser, "International");
    expect(await screen.findByText("Saved: International")).toBeVisible();
    expect(worldPart.queryByText("Not saved yet")).not.toBeInTheDocument();
    expect(vietnamPart.getByText("Not saved yet")).toBeVisible();
    expect(vietnamPart.getByLabelText("Name")).toHaveValue("");
    expect(changeRequests).toHaveLength(0);
    expect(new URL(listingRequests[0]?.url ?? "").pathname).toBe(
      "/v1/admin/products/product-1/listings/intl",
    );
    expect(await listingRequests[0]?.json()).toEqual({
      name: "Speaker",
      description: "Loa nhỏ.",
      price: 2450,
      currency: "USD",
      is_active: true,
    });
    await savePart(currentUser, "Việt Nam");
    expect(vietnamPart.getByLabelText("Name")).toBeInvalid();
    expect(listingRequests).toHaveLength(1);
  });

  it("starts to sell in another market", async () => {
    const { listingRequests } = playAdminProduct();
    const { currentUser } = renderAdminApp("/products/product-1");
    const worldPart = await findPart("International");
    expect(worldPart.getByText("This product is not sold here.")).toBeVisible();
    await currentUser.click(worldPart.getByRole("button", { name: "Sell in International" }));
    await typeIntoPart(currentUser, worldPart, "Name", "Speaker");
    await currentUser.click(worldPart.getByRole("button", { name: "Do not sell here" }));
    expect(worldPart.queryByText("Not saved yet")).not.toBeInTheDocument();
    await currentUser.click(worldPart.getByRole("button", { name: "Sell in International" }));
    expect(worldPart.getByLabelText("Name")).toHaveValue("");
    await typeIntoPart(currentUser, worldPart, "Name", "Speaker");
    await typeIntoPart(currentUser, worldPart, /^Price/, "5");
    await savePart(currentUser, "International");
    expect(await screen.findByText("Saved: International")).toBeVisible();
    expect(await listingRequests[0]?.json()).toMatchObject({ name: "Speaker", price: 500 });
    expect(worldPart.getByRole("button", { name: "Stop selling in International" })).toBeVisible();
    expect(worldPart.getByLabelText(/^Price/)).toHaveValue("5.00");
  });

  it("ends the sale in a market only after the question", async () => {
    const { removeRequests } = playAdminProduct({ listings: [makeListing(), abroadListing] });
    const { currentUser } = renderAdminApp("/products/product-1");
    const vietnamPart = await findPart("Việt Nam");
    await currentUser.click(vietnamPart.getByRole("button", { name: "Stop selling in Việt Nam" }));
    const saleDialog = within(screen.getByRole("dialog", { name: "Stop selling in Việt Nam?" }));
    expect(removeRequests).toHaveLength(0);
    await currentUser.click(saleDialog.getByRole("button", { name: "Stop selling in Việt Nam" }));
    expect(await screen.findByText("No longer sold in Việt Nam")).toBeVisible();
    expect(vietnamPart.getByText("This product is not sold here.")).toBeVisible();
    expect(new URL(removeRequests[0]?.url ?? "").pathname).toBe("/v1/admin/products/product-1/listings/vn");
    // The page is named after the market that is left.
    expect(screen.getByRole("heading", { name: "Speaker" })).toBeVisible();
  });

  it("asks before it replaces a stock that changed meanwhile", async () => {
    const { changeRequests, productState } = playAdminProduct({ stock_quantity: 10 });
    const { currentUser } = renderAdminApp("/products/product-1");
    await typeInto(currentUser, "Stock", "30");
    productState.current = { ...productState.current, stock_quantity: 8 };
    await savePart(currentUser, DETAILS);
    const stockDialog = within(await screen.findByRole("dialog"));
    expect(stockDialog.getByText(/It was 10 .* is 8 now. Set it to 30\?/)).toBeVisible();
    await currentUser.click(stockDialog.getByRole("button", { name: "Go back" }));
    expect(changeRequests).toHaveLength(0);
    expect(screen.getByLabelText("Stock")).toHaveAccessibleDescription("In stock now: 8");
    // The admin has seen the new number, so the next one counts.
    await typeInto(currentUser, "Stock", "28");
    await savePart(currentUser, DETAILS);
    expect(await screen.findByText(`Saved: ${DETAILS}`)).toBeVisible();
    expect(await changeRequests[0]?.json()).toEqual({ stock_quantity: 28 });
  });

  it("removes a description that was emptied, and hides the product", async () => {
    const { listingRequests } = playAdminProduct();
    const { currentUser } = renderAdminApp("/products/product-1");
    await typeInto(currentUser, /^Description/, "");
    await currentUser.click(screen.getByLabelText("Show in the shop"));
    await savePart(currentUser, "Việt Nam");
    expect(await screen.findByText("Saved: Việt Nam")).toBeVisible();
    expect(await listingRequests[0]?.json()).toMatchObject({
      name: "Loa",
      description: null,
      is_active: false,
    });
  });

  it("shows at the field what the API refuses in a market", async () => {
    playAdminProduct();
    answerRequest("put", LISTING_PATH, () =>
      makeProblem(422, "validation_failed", { fieldCodes: { price: "out_of_range" } }),
    );
    const { currentUser } = renderAdminApp("/products/product-1");
    await typeInto(currentUser, /^Price/, "6");
    await savePart(currentUser, "Việt Nam");
    await waitFor(() =>
      expect(screen.getByLabelText(/^Price/)).toHaveAccessibleDescription(/price is out_of_range/),
    );
  });

  it("deletes only after the question", async () => {
    playAdminProduct();
    const deleteRequests = answerRequest(
      "delete",
      PRODUCT_PATH,
      () => new HttpResponse(null, { status: 204 }),
    );
    const { currentUser, getPageAddress } = renderAdminApp("/products/product-1");
    await currentUser.click(await screen.findByRole("button", { name: "Delete" }));
    expect(within(screen.getByRole("dialog")).getByText(/its SKU stays taken/)).toBeVisible();
    await currentUser.click(screen.getByRole("button", { name: "Go back" }));
    expect(deleteRequests).toHaveLength(0);
    await currentUser.click(screen.getByRole("button", { name: "Delete" }));
    await currentUser.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("table")).toBeVisible();
    expect(getPageAddress()).toBe("/products");
    expect(deleteRequests).toHaveLength(1);
  });

  it("names the part that would be lost", async () => {
    playAdminProduct({ listings: [makeListing(), abroadListing] });
    const { currentUser, getPageAddress } = renderAdminApp("/products/product-1");
    const worldPart = await findPart("International");
    await typeIntoPart(currentUser, worldPart, /^Price/, "5");
    await currentUser.click(screen.getByRole("link", { name: "Products" }));
    const leaveDialog = within(screen.getByRole("dialog"));
    expect(leaveDialog.getByText("Not saved yet, and lost when you leave: International")).toBeVisible();
    await currentUser.click(leaveDialog.getByRole("button", { name: "Go back" }));
    expect(getPageAddress()).toBe("/products/product-1");
    expect(worldPart.getByLabelText(/^Price/)).toHaveValue("5");
    await currentUser.click(screen.getByRole("link", { name: "Products" }));
    await currentUser.click(screen.getByRole("button", { name: "Leave the page" }));
    expect(await screen.findByRole("table")).toBeVisible();
  });

  it("says when the product does not exist", async () => {
    answerRequest("get", PRODUCT_PATH, () => makeProblem(404, "not_found"));
    renderAdminApp("/products/product-9");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});

describe("categories", () => {
  it("are listed with their children below them", async () => {
    renderAdminApp("/categories");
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
    const { currentUser, getPageAddress } = renderAdminApp("/categories/new");
    await typeInto(currentUser, "Name (Vietnamese)", "Điện thoại");
    expect(screen.getByLabelText("Slug")).toHaveValue("dien-thoai");
    await typeInto(currentUser, "Slug", "phones");
    await currentUser.type(screen.getByLabelText("Name (Vietnamese)"), " mới");
    expect(screen.getByLabelText("Slug")).toHaveValue("phones");
    await currentUser.selectOptions(screen.getByLabelText("Belongs to"), "category-3");
    await pressSave(currentUser);
    expect(await screen.findByRole("table")).toBeVisible();
    expect(getPageAddress()).toBe("/categories");
    expect(await createRequests[0]?.json()).toEqual({
      slug: "phones",
      name: { vi: "Điện thoại mới" },
      parent_id: "category-3",
      position: 0,
    });
  });

  it("ask for the default language first, and take the slug from it", async () => {
    defaultLanguage.writeText("en");
    const createRequests = answerRequest("post", "/v1/admin/categories", () =>
      HttpResponse.json(topCategory, { status: 201 }),
    );
    const { currentUser } = renderAdminApp("/categories/new");
    await typeInto(currentUser, "Name (English)", "Phones");
    expect(screen.getAllByRole("textbox")[0]).toHaveAccessibleName("Name (English)");
    expect(screen.getByLabelText(/^Name \(Vietnamese\)/)).toHaveAccessibleName(/optional/);
    await pressSave(currentUser);
    await waitFor(() => expect(createRequests).toHaveLength(1));
    expect(await createRequests[0]?.json()).toMatchObject({ slug: "phones", name: { en: "Phones" } });
  });

  it("say in which market a missing name hides them, and are saved without it", async () => {
    const createRequests = answerRequest("post", "/v1/admin/categories", () =>
      HttpResponse.json(topCategory, { status: 201 }),
    );
    const { currentUser } = renderAdminApp("/categories/new");
    await typeInto(currentUser, "Name (Vietnamese)", "Quà");
    await waitFor(() =>
      expect(screen.getByLabelText("Name (Vietnamese)")).toHaveAccessibleDescription("Shown in Việt Nam"),
    );
    expect(screen.getByLabelText(/^Name \(English\)/)).toHaveAccessibleDescription(
      "Without this name, the category is not shown in International",
    );
    await pressSave(currentUser);
    await waitFor(() => expect(createRequests).toHaveLength(1));
    expect(await createRequests[0]?.json()).toMatchObject({ name: { vi: "Quà" } });
  });

  it("show one that has only an English name", async () => {
    const englishCategory = makeCategory({ id: "category-4", slug: "gifts", name: { en: "Gifts" } });
    answerRequest("get", "/v1/admin/categories", makeListPage(topCategory, englishCategory));
    renderAdminApp("/categories?missing=vi");
    const categoryTable = within(await screen.findByRole("table"));
    expect(categoryTable.getAllByRole("link").map((nameLink) => nameLink.textContent)).toEqual(["Gifts"]);
  });

  it("can be narrowed to those without a name in a language", async () => {
    const { currentUser } = renderAdminApp("/categories?missing=vi");
    expect(await screen.findByText("No category misses this name")).toBeVisible();
    await currentUser.selectOptions(screen.getByLabelText("Without a name in"), "All");
    expect(await screen.findByRole("table")).toBeVisible();
  });

  it("offer only top categories as parents, and none to a category with children", async () => {
    const { unmount } = renderAdminApp("/categories/category-3");
    const listParents = () =>
      within(screen.getByLabelText("Belongs to"))
        .getAllByRole("option")
        .map((parentOption) => parentOption.textContent);
    await screen.findByLabelText("Belongs to");
    expect(listParents()).toEqual(["Nothing: it is a top category", "Audio"]);
    unmount();
    renderAdminApp("/categories/category-1");
    await screen.findByLabelText("Belongs to");
    expect(listParents()).toEqual(["Nothing: it is a top category"]);
  });

  it("explain that a saved name cannot be removed", async () => {
    const { currentUser } = renderAdminApp("/categories/category-1");
    await typeInto(currentUser, /^Name \(English\)/, "");
    await pressSave(currentUser);
    expect(screen.getByText("A saved text can be changed, but not removed")).toBeVisible();
  });

  it("send only what was changed", async () => {
    const changeRequests = answerRequest("patch", CATEGORY_PATH, topCategory);
    const { currentUser } = renderAdminApp("/categories/category-1");
    await typeInto(currentUser, "Position", "7");
    await pressSave(currentUser);
    expect(await screen.findByRole("table")).toBeVisible();
    expect(await changeRequests[0]?.json()).toEqual({ position: 7 });
  });

  it("explain why one in use cannot be deleted", async () => {
    answerRequest("delete", CATEGORY_PATH, () => makeProblem(409, "invalid_state"));
    const { currentUser } = renderAdminApp("/categories/category-1");
    await currentUser.click(await screen.findByRole("button", { name: "Delete" }));
    await currentUser.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(await screen.findByText(/still has products or categories in it/)).toBeVisible();
  });
});
