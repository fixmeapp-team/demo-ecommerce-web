import { screen, waitFor } from "@testing-library/react";
import { delay, HttpResponse } from "msw";
import { addGuestItem } from "@/features/cart/guest-cart";
import { accessToken } from "@/shared/api/access-token";
import type { Order } from "@/shared/api/contract-models";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { playCustomerCart } from "@/shared/testing/fake-cart";
import { renderApp } from "@/shared/testing/render-app";
import { makeCart, makeCartItem, makeOrder } from "@/shared/testing/sample-shop";
import { startTestSession } from "@/shared/testing/start-test-session";

type CurrentUser = ReturnType<typeof renderApp>["currentUser"];

const addressValues = { "House number and street": "12 Lý Tự Trọng", "City or province": "Hồ Chí Minh" };

async function fillAddress(currentUser: CurrentUser, changedValues: Record<string, string> = {}) {
  for (const [fieldLabel, fieldValue] of Object.entries({ ...addressValues, ...changedValues })) {
    const fieldInput = await screen.findByLabelText(new RegExp(`^${fieldLabel}`));
    await currentUser.clear(fieldInput);
    if (fieldValue !== "") await currentUser.click(fieldInput).then(() => currentUser.paste(fieldValue));
  }
}

const pressPlaceOrder = (currentUser: CurrentUser) =>
  currentUser.click(screen.getByRole("button", { name: "Place the order" }));

const readKey = (apiRequest: Request | undefined) => apiRequest?.headers.get("Idempotency-Key");

/** Plays the orders: the same key gives the same order. `loseAnswers` places the order, but breaks the connection. */
function playOrders({ loseAnswers = false } = {}) {
  const orderMap = new Map<string, Order>();
  const orderState = { loseAnswers };
  const placeRequests = answerRequest("post", "/v1/me/orders", ({ request: apiRequest }) => {
    const attemptKey = readKey(apiRequest as Request) ?? "";
    const placedOrder = orderMap.get(attemptKey) ?? makeOrder({ id: `order-${orderMap.size + 1}` });
    orderMap.set(attemptKey, placedOrder);
    answerRequest("get", "/v1/me/orders/:orderId", placedOrder);
    answerRequest("get", "/v1/me/cart", makeCart());
    return orderState.loseAnswers ? HttpResponse.error() : HttpResponse.json(placedOrder, { status: 201 });
  });
  return { placeRequests, orderMap, orderState };
}

beforeEach(() => {
  answerRequest("get", "/v1/categories", makeListPage());
  startTestSession({ phone: "+84901234567", phone_country_code: "VN" });
  playCustomerCart(makeCartItem({ quantity: 2 }));
});

describe("the checkout", () => {
  it("sends the address and leads to the payment", async () => {
    const { placeRequests } = playOrders();
    const { currentUser, getPageAddress } = renderApp("/checkout");
    await fillAddress(currentUser, { Note: "Giờ hành chính" });
    expect(screen.getByLabelText("Name of the recipient")).toHaveValue("An Văn Nguyễn");
    await pressPlaceOrder(currentUser);
    expect(await screen.findByRole("heading", { name: "Pay for ORD-2612-0001" })).toBeVisible();
    expect(getPageAddress()).toBe("/orders/order-1/pay");
    expect(await placeRequests[0]?.json()).toEqual({
      shipping_address: {
        recipient_name: "An Văn Nguyễn",
        phone: "+84901234567",
        address_line_1: "12 Lý Tự Trọng",
        address_line_2: null,
        city: "Hồ Chí Minh",
        country_code: "VN",
      },
      note: "Giờ hành chính",
    });
    expect(await screen.findByRole("link", { name: "Cart: 0 products" })).toBeVisible();
  });

  it.each([
    ["Name of the recipient", "", "This is required"],
    ["Name of the recipient", "a".repeat(101), "At most 100 characters"],
    ["Phone number", "", "This is not a phone number of the chosen country"],
    ["House number and street", " ", "This is required"],
    ["House number and street", "a".repeat(256), "At most 255 characters"],
    ["City or province", "", "This is required"],
    ["Note", "a".repeat(501), "At most 500 characters"],
  ])("refuses the field %s with %j", async (fieldLabel, wrongValue, expectedError) => {
    const { placeRequests } = playOrders();
    const { currentUser } = renderApp("/checkout");
    await fillAddress(currentUser, { [fieldLabel]: wrongValue });
    await pressPlaceOrder(currentUser);
    const fieldInput = screen.getByLabelText(new RegExp(`^${fieldLabel}`));
    await waitFor(() => expect(fieldInput).toHaveAccessibleDescription(expectedError));
    expect(placeRequests).toHaveLength(0);
  });

  it("accepts the longest values", async () => {
    const { placeRequests } = playOrders();
    const { currentUser } = renderApp("/checkout");
    await fillAddress(currentUser, {
      "Name of the recipient": "a".repeat(100),
      "House number and street": "a".repeat(255),
      "City or province": "a".repeat(100),
      Note: "a".repeat(500),
    });
    await pressPlaceOrder(currentUser);
    await waitFor(() => expect(placeRequests).toHaveLength(1));
  });

  it("shortens a name that is too long for an address", async () => {
    startTestSession({ first_name: "a".repeat(255) });
    playCustomerCart(makeCartItem());
    renderApp("/checkout");
    expect(await screen.findByLabelText("Name of the recipient")).toHaveValue("a".repeat(100));
  });

  it("places one order for two clicks", async () => {
    const placeRequests = answerRequest("post", "/v1/me/orders", async () => {
      await delay(50);
      return HttpResponse.json(makeOrder(), { status: 201 });
    });
    answerRequest("get", "/v1/me/orders/:orderId", makeOrder());
    const { currentUser } = renderApp("/checkout");
    await fillAddress(currentUser);
    await currentUser.dblClick(screen.getByRole("button", { name: "Place the order" }));
    expect(await screen.findByRole("heading", { name: /^Pay for/ })).toBeVisible();
    expect(placeRequests).toHaveLength(1);
  });

  it("finds the order again when the answer was lost", async () => {
    const { placeRequests, orderMap, orderState } = playOrders({ loseAnswers: true });
    const { currentUser } = renderApp("/checkout");
    await fillAddress(currentUser);
    await pressPlaceOrder(currentUser);
    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach the shop.");
    orderState.loseAnswers = false;
    await pressPlaceOrder(currentUser);
    expect(await screen.findByRole("heading", { name: /^Pay for/ })).toBeVisible();
    expect(orderMap.size).toBe(1);
    expect(readKey(placeRequests[1])).toBe(readKey(placeRequests[0]));
  });

  it("finds the order again after a reload, although the cart is empty now", async () => {
    const { orderMap, orderState } = playOrders({ loseAnswers: true });
    const { currentUser, unmount } = renderApp("/checkout");
    await fillAddress(currentUser);
    await pressPlaceOrder(currentUser);
    await screen.findByRole("alert");
    unmount();
    orderState.loseAnswers = false;
    const { getPageAddress } = renderApp("/checkout");
    expect(await screen.findByRole("heading", { name: /^Pay for/ })).toBeVisible();
    expect(getPageAddress()).toBe("/orders/order-1/pay");
    expect(orderMap.size).toBe(1);
  });

  it("uses a new key when the address has changed", async () => {
    const placeRequests = answerRequest("post", "/v1/me/orders", () => HttpResponse.error());
    const { currentUser } = renderApp("/checkout");
    await fillAddress(currentUser);
    await pressPlaceOrder(currentUser);
    await screen.findByRole("alert");
    await fillAddress(currentUser, { "City or province": "Hà Nội" });
    await pressPlaceOrder(currentUser);
    await waitFor(() => expect(placeRequests).toHaveLength(2));
    expect(readKey(placeRequests[1])).not.toBe(readKey(placeRequests[0]));
  });

  it("leads back to the cart when a product is out of stock, and keeps the address", async () => {
    answerRequest("post", "/v1/me/orders", () => {
      playCustomerCart(makeCartItem({ quantity: 2, available_quantity: 1 }));
      return makeProblem(422, "validation_failed", {
        fieldCodes: { "cart.items.line-of-product-1": "out_of_stock" },
      });
    });
    const { currentUser, getPageAddress } = renderApp("/checkout");
    await fillAddress(currentUser);
    await pressPlaceOrder(currentUser);
    expect(await screen.findByText("Only 1 left")).toBeVisible();
    expect(getPageAddress()).toBe("/cart");
    await currentUser.click(screen.getByRole("button", { name: "Take 1" }));
    await currentUser.click(await screen.findByRole("link", { name: "Check out" }));
    expect(await screen.findByLabelText("City or province")).toHaveValue("Hồ Chí Minh");
  });

  it("shows the API's errors at the fields", async () => {
    answerRequest("post", "/v1/me/orders", () =>
      makeProblem(422, "validation_failed", { fieldCodes: { "shipping_address.city": "too_long" } }),
    );
    const { currentUser } = renderApp("/checkout");
    await fillAddress(currentUser);
    await pressPlaceOrder(currentUser);
    expect(await screen.findByText("shipping_address.city is too_long")).toBeVisible();
  });

  it("leads to the cart when it is empty or has problems", async () => {
    playCustomerCart();
    const { getPageAddress, unmount } = renderApp("/checkout");
    await waitFor(() => expect(getPageAddress()).toBe("/cart"));
    unmount();
    playCustomerCart(makeCartItem({ quantity: 2, available_quantity: 1 }));
    const { getPageAddress: getSecondAddress } = renderApp("/checkout");
    await waitFor(() => expect(getSecondAddress()).toBe("/cart"));
  });

  it("goes on after a guest has signed in, while the products are still being moved", async () => {
    localStorage.clear();
    playCustomerCart();
    answerRequest("post", "/v1/me/cart/items", async () => {
      await delay(50);
      return undefined; // Falls through to the cart above.
    });
    addGuestItem("product-1", 2);
    accessToken.writeText("1|session");
    const { getPageAddress } = renderApp("/checkout");
    expect(await screen.findByLabelText("Name of the recipient")).toBeVisible();
    expect(getPageAddress()).toBe("/checkout");
  });

  it("asks visitors to sign in, and comes back", async () => {
    localStorage.clear();
    const { getPageAddress } = renderApp("/checkout");
    await waitFor(() => expect(getPageAddress()).toBe("/sign-in?return_to=%2Fcheckout"));
  });
});

describe("the payment", () => {
  const paidOrder = makeOrder({ status: "paid", paid_at: "2026-12-05T08:35:00Z" });

  it("pays, and shows the order", async () => {
    answerRequest("get", "/v1/me/orders/:orderId", makeOrder());
    const payRequests = answerRequest("post", "/v1/me/orders/:orderId/pay", () => {
      answerRequest("get", "/v1/me/orders/:orderId", paidOrder);
      return HttpResponse.json(paidOrder);
    });
    const { currentUser, getPageAddress } = renderApp("/orders/order-1/pay");
    await currentUser.click(await screen.findByRole("button", { name: "Pay now" }));
    expect(await screen.findByRole("heading", { name: "Order ORD-2612-0001" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Pay now" })).not.toBeInTheDocument();
    expect(screen.queryByText("Waiting for payment")).not.toBeInTheDocument();
    expect(getPageAddress()).toBe("/orders/order-1");
    expect(await payRequests[0]?.json()).toEqual({ payment_method: "fake_card", test_outcome: "succeeded" });
  });

  it("can be tried again after it was declined", async () => {
    answerRequest("get", "/v1/me/orders/:orderId", makeOrder());
    const payRequests = answerRequest(
      "post",
      "/v1/me/orders/:orderId/pay",
      async ({ request: apiRequest }) => {
        const { test_outcome: testOutcome } = (await apiRequest.json()) as { test_outcome: string };
        return testOutcome === "failed"
          ? makeProblem(422, "payment_failed", { detail: "Declined." })
          : HttpResponse.json(paidOrder);
      },
    );
    const { currentUser } = renderApp("/orders/order-1/pay");
    await currentUser.click(await screen.findByLabelText("Decline this payment"));
    await currentUser.click(screen.getByRole("button", { name: "Pay now" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Declined.");
    await currentUser.click(screen.getByLabelText("Decline this payment"));
    await currentUser.click(screen.getByRole("button", { name: "Pay now" }));
    expect(await screen.findByRole("heading", { name: /^Order/ })).toBeVisible();
    expect(payRequests).toHaveLength(2);
  });

  it("shows the order when it was paid in another tab", async () => {
    answerRequest("get", "/v1/me/orders/:orderId", makeOrder());
    answerRequest("post", "/v1/me/orders/:orderId/pay", () => {
      answerRequest("get", "/v1/me/orders/:orderId", paidOrder);
      return makeProblem(409, "invalid_state");
    });
    const { currentUser } = renderApp("/orders/order-1/pay");
    await currentUser.click(await screen.findByRole("button", { name: "Pay now" }));
    expect(await screen.findByRole("heading", { name: "Order ORD-2612-0001" })).toBeVisible();
    expect(screen.queryByText("Waiting for payment")).not.toBeInTheDocument();
  });

  it("explains an order that was canceled because nobody paid", async () => {
    answerRequest(
      "get",
      "/v1/me/orders/:orderId",
      makeOrder({ status: "canceled", canceled_at: "2026-12-05T09:01:00Z" }),
    );
    renderApp("/orders/order-1/pay");
    expect(await screen.findByText(/Unpaid orders are canceled after 30 minutes/)).toBeVisible();
    expect(screen.queryByRole("link", { name: "Pay now" })).not.toBeInTheDocument();
  });

  it("says how long there is to pay", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-05T08:47:30Z"));
    answerRequest("get", "/v1/me/orders/:orderId", makeOrder());
    renderApp("/orders/order-1/pay");
    expect(await screen.findByText(/Pay before 4:00\sPM \(13 minutes left\)/)).toBeVisible();
  });

  it("does not show the order of somebody else", async () => {
    answerRequest("get", "/v1/me/orders/:orderId", () => makeProblem(404, "not_found"));
    renderApp("/orders/order-2/pay");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});
