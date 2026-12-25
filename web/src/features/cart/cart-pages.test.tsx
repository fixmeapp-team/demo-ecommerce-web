import { act, screen, waitFor, within } from "@testing-library/react";
import { delay } from "msw";
import { accessToken } from "@/shared/api/access-token";
import { setCurrentMarket } from "@/shared/market/current-market";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { playCustomerCart, playMarketCarts } from "@/shared/testing/fake-cart";
import { renderApp } from "@/shared/testing/render-app";
import {
  makeCart,
  makeCartItem,
  makeProduct,
  makeUser,
  SAMPLE_MARKETS,
  VIETNAM_MARKET,
  WORLD_MARKET,
} from "@/shared/testing/sample-shop";
import { startTestSession } from "@/shared/testing/start-test-session";
import { addGuestItem, readGuestCart } from "./guest-cart";

beforeEach(() => {
  setCurrentMarket(WORLD_MARKET, SAMPLE_MARKETS);
  answerRequest("get", "/v1/categories", makeListPage());
  answerRequest("get", "/v1/products/:productId", makeProduct());
});

const findCartLink = (linkLabel: string) => screen.findByRole("link", { name: linkLabel });

describe("adding to the cart", () => {
  it("works for a guest, and stays after a reload", async () => {
    const { currentUser, unmount } = renderApp("/products/product-1");
    await currentUser.click(await screen.findByRole("button", { name: "One more" }));
    await currentUser.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(await screen.findByText("Added to your cart")).toBeVisible();
    expect(await findCartLink("Cart: 2 products")).toBeVisible();
    unmount();
    renderApp("/cart");
    expect(await screen.findByRole("link", { name: "Speaker" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Quantity of Speaker" })).toHaveValue("2");
    expect(screen.getAllByText(/39\.98/)).toHaveLength(2);
  });

  it("explains the limits to a guest", async () => {
    addGuestItem("product-1", 99);
    const { currentUser } = renderApp("/products/product-1");
    await currentUser.click(await screen.findByRole("button", { name: "Add to cart" }));
    expect(await screen.findByText("At most 99 of one product")).toBeVisible();
  });

  it("works for a customer", async () => {
    startTestSession();
    const customerCart = playCustomerCart(makeCartItem({ quantity: 1 }));
    const { currentUser } = renderApp("/products/product-1");
    await currentUser.click(await screen.findByRole("button", { name: "Add to cart" }));
    expect(await findCartLink("Cart: 2 products")).toBeVisible();
    expect(customerCart.readQuantityMap()).toEqual({ "product-1": 2 });
  });

  it("shows why the API refuses", async () => {
    startTestSession();
    answerRequest("post", "/v1/me/cart/items", () =>
      makeProblem(422, "validation_failed", { detail: "Too many." }),
    );
    const { currentUser } = renderApp("/products/product-1");
    await currentUser.click(await screen.findByRole("button", { name: "Add to cart" }));
    expect(await screen.findByText("Too many.")).toBeVisible();
    expect(screen.queryByText("Added to your cart")).not.toBeInTheDocument();
  });

  it("is not offered for a product out of stock", async () => {
    answerRequest("get", "/v1/products/:productId", makeProduct({ is_in_stock: false }));
    renderApp("/products/product-1");
    expect(await screen.findByText("Out of stock")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Add to cart" })).not.toBeInTheDocument();
  });
});

describe("the cart page", () => {
  it("counts quick clicks, and the server has the last quantity", async () => {
    startTestSession();
    const customerCart = playCustomerCart(makeCartItem({ quantity: 1 }));
    const { currentUser } = renderApp("/cart");
    const plusButton = await screen.findByRole("button", { name: "One more" });
    for (let clickCount = 0; clickCount < 5; clickCount += 1) await currentUser.click(plusButton);
    expect(screen.getByRole("textbox", { name: "Quantity of Speaker" })).toHaveValue("6");
    await waitFor(() => expect(customerCart.readQuantityMap()).toEqual({ "product-1": 6 }));
    expect(screen.getByRole("textbox", { name: "Quantity of Speaker" })).toHaveValue("6");
    expect(await findCartLink("Cart: 6 products")).toBeVisible();
  });

  it("goes back to the old quantity when the API refuses the change", async () => {
    startTestSession();
    playCustomerCart(makeCartItem({ quantity: 3 }));
    answerRequest("patch", "/v1/me/cart/items/:lineId", () =>
      makeProblem(422, "validation_failed", { detail: "No." }),
    );
    const { currentUser } = renderApp("/cart");
    await currentUser.click(await screen.findByRole("button", { name: "One more" }));
    expect(await screen.findByText("No.")).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Quantity of Speaker" })).toHaveValue("3"),
    );
  });

  it("offers what is left, and opens the checkout after that", async () => {
    startTestSession();
    playCustomerCart(makeCartItem({ quantity: 5, available_quantity: 2 }));
    const { currentUser } = renderApp("/cart");
    expect(await screen.findByText("Only 2 left")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Check out" })).not.toBeInTheDocument();
    await currentUser.click(screen.getByRole("button", { name: "Take 2" }));
    expect(await screen.findByRole("link", { name: "Check out" })).toHaveAttribute("href", "/checkout");
  });

  it("asks to remove a product that is not available", async () => {
    startTestSession();
    playCustomerCart(makeCartItem({ is_available: false, available_quantity: 0 }));
    const { currentUser } = renderApp("/cart");
    expect(await screen.findByText("Not available right now")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Check out" })).not.toBeInTheDocument();
    await currentUser.click(screen.getByRole("button", { name: "Remove Speaker" }));
    expect(await screen.findByText("Your cart is empty")).toBeVisible();
    expect(screen.getByRole("link", { name: "See all products" })).toHaveAttribute("href", "/products");
  });

  it("adds up only what can be ordered", async () => {
    startTestSession();
    playCustomerCart(
      makeCartItem({ quantity: 1 }),
      makeCartItem({
        product_id: "product-2",
        unit_price: 70_000,
        is_available: false,
        available_quantity: 0,
      }),
    );
    const { currentUser } = renderApp("/cart");
    const totalPart = within(await screen.findByRole("region", { name: "Total" }));
    expect(totalPart.getByText(/^\$10\.00/)).toBeVisible();
    await currentUser.click(screen.getAllByRole("button", { name: "One more" })[0] as HTMLElement);
    expect(await totalPart.findByText(/^\$20\.00/)).toBeVisible();
  });

  it("shows a guest which product is no longer sold", async () => {
    addGuestItem("gone", 1);
    answerRequest("get", "/v1/products/gone", () => makeProblem(404, "not_found"));
    const { currentUser } = renderApp("/cart");
    await currentUser.click(
      await screen.findByRole("button", { name: "Remove A product that is no longer sold" }),
    );
    expect(await screen.findByText("Your cart is empty")).toBeVisible();
  });

  it("asks before it is emptied", async () => {
    addGuestItem("product-1", 1);
    const { currentUser } = renderApp("/cart");
    await currentUser.click(await screen.findByRole("button", { name: "Empty the cart" }));
    const questionDialog = within(screen.getByRole("dialog"));
    await currentUser.click(questionDialog.getByRole("button", { name: "Go back" }));
    expect(readGuestCart()).toHaveLength(1);
    await currentUser.click(screen.getByRole("button", { name: "Empty the cart" }));
    await currentUser.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Empty the cart" }),
    );
    expect(await screen.findByText("Your cart is empty")).toBeVisible();
  });
});

describe("the cart of another market", () => {
  it("is mentioned to a guest, with a link", async () => {
    addGuestItem("product-1", 2, "vn");
    renderApp("/cart");
    expect(await screen.findByText("Your cart is empty")).toBeVisible();
    expect(screen.getByText(/You also have 2 products in the cart of the shop “Việt Nam”/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Open that cart" })).toHaveAttribute("href", "/vn/cart");
    expect(await findCartLink("Cart: 0 products")).toBeVisible();
  });

  it("is mentioned to a customer, and not when it is empty", async () => {
    startTestSession();
    playMarketCarts([{ market: VIETNAM_MARKET, startItems: [makeCartItem({ quantity: 1 })] }]);
    const { unmount } = renderApp("/cart");
    expect(await screen.findByText(/You also have 1 product in the cart/)).toBeVisible();
    unmount();
    renderApp("/cart", VIETNAM_MARKET);
    expect(await screen.findByRole("link", { name: "Speaker" })).toBeVisible();
    expect(screen.queryByText(/International/, { selector: "[role=status]" })).not.toBeInTheDocument();
  });
});

describe("a guest who signs in", () => {
  it("finds the products of both markets, each in its own cart", async () => {
    addGuestItem("product-1", 2);
    addGuestItem("product-1", 5, "vn");
    answerRequest("get", "/v1/me", makeUser());
    const customerCarts = playMarketCarts([]);
    accessToken.writeText("1|session");
    renderApp("/cart");
    expect(await findCartLink("Cart: 2 products")).toBeVisible();
    await waitFor(() => expect(customerCarts.readQuantityMap("vn")).toEqual({ "product-1": 5 }));
    expect(customerCarts.readQuantityMap("intl")).toEqual({ "product-1": 2 });
    expect(customerCarts.addRequests).toHaveLength(2);
    expect(readGuestCart("vn")).toEqual([]);
    expect(await screen.findByText(/You also have 5 products/)).toBeVisible();
  });

  it("does not move the first market again when the second one fails", async () => {
    addGuestItem("product-1", 2);
    addGuestItem("product-1", 5, "vn");
    answerRequest("get", "/v1/me", makeUser());
    const customerCarts = playMarketCarts([]);
    let isBroken = true;
    answerRequest("post", "/v1/me/cart/items", ({ request: apiRequest }) =>
      isBroken && apiRequest.headers.get("X-Market") === "vn"
        ? makeProblem(500, "internal_error")
        : undefined,
    );
    accessToken.writeText("1|session");
    const { unmount } = renderApp("/cart");
    expect(await findCartLink("Cart: 2 products")).toBeVisible();
    await waitFor(() => expect(readGuestCart("vn")[0]?.arrivedQuantity).toBe(5));
    unmount();
    isBroken = false;
    renderApp("/cart");
    await waitFor(() => expect(customerCarts.readQuantityMap("vn")).toEqual({ "product-1": 5 }));
    expect(customerCarts.readQuantityMap("intl")).toEqual({ "product-1": 2 });
  });

  it("finds the products in the customer's cart", async () => {
    addGuestItem("product-1", 2);
    answerRequest("get", "/v1/me", makeUser());
    const customerCart = playCustomerCart(makeCartItem({ quantity: 1 }));
    renderApp("/cart");
    expect(await findCartLink("Cart: 2 products")).toBeVisible();
    act(() => accessToken.writeText("1|session"));
    expect(await findCartLink("Cart: 3 products")).toBeVisible();
    expect(customerCart.addRequests).toHaveLength(1);
    expect(readGuestCart()).toEqual([]);
  });

  it("never sees the cart without the products that are still being moved", async () => {
    addGuestItem("product-1", 2);
    answerRequest("get", "/v1/me", makeUser());
    const customerCart = playCustomerCart();
    answerRequest("post", "/v1/me/cart/items", async () => {
      await delay(80);
      return undefined; // Falls through to the cart above.
    });
    renderApp("/cart");
    await screen.findByRole("link", { name: "Speaker" });
    const seenTexts: string[] = [];
    const pageWatcher = new MutationObserver(() => seenTexts.push(document.body.textContent));
    pageWatcher.observe(document.body, { childList: true, subtree: true });
    act(() => accessToken.writeText("1|session"));
    await waitFor(() => expect(customerCart.readQuantityMap()).toEqual({ "product-1": 2 }));
    expect(await screen.findByRole("link", { name: "Speaker" })).toBeVisible();
    pageWatcher.disconnect();
    expect(seenTexts.length).toBeGreaterThan(0);
    expect(seenTexts.filter((seenText) => seenText.includes("Your cart is empty"))).toEqual([]);
  });

  it("still gets the own cart when the products cannot be moved now", async () => {
    addGuestItem("product-2", 2);
    answerRequest("get", "/v1/me", makeUser());
    playCustomerCart(makeCartItem({ quantity: 1 }));
    answerRequest("post", "/v1/me/cart/items", () => makeProblem(500, "internal_error"));
    accessToken.writeText("1|session");
    renderApp("/cart");
    expect(await screen.findByRole("link", { name: "Speaker" })).toBeVisible();
    expect(readGuestCart()).toHaveLength(1);
  });

  it("reads which products could not be moved", async () => {
    addGuestItem("product-1", 2);
    answerRequest("get", "/v1/me", makeUser());
    answerRequest("get", "/v1/me/cart", makeCart());
    answerRequest("post", "/v1/me/cart/items", () => makeProblem(422, "validation_failed"));
    accessToken.writeText("1|session");
    renderApp("/cart");
    expect(await screen.findByText("Not moved to your cart: Speaker")).toBeVisible();
  });
});
