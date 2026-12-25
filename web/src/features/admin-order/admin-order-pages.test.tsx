import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { delay, HttpResponse } from "msw";
import type { Order, OrderStatus } from "@/shared/api/contract-models";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { renderAdminApp, startAdminTestSession } from "@/shared/testing/render-admin-app";
import { makeAdminOrder, makeOrder, makeUser } from "@/shared/testing/sample-shop";

const ORDERS_PATH = "/v1/admin/orders";
const ORDER_PATH = "/v1/admin/orders/:orderId";
const ACTION_LABELS = ["Mark as shipped", "Mark as delivered", "Cancel the order"];
type CurrentUser = ReturnType<typeof renderAdminApp>["currentUser"];

const readQuery = (apiRequest: Request | undefined) =>
  Object.fromEntries(new URL(apiRequest?.url ?? "http://none").searchParams);

const confirmAction = async (currentUser: CurrentUser, actionLabel: string) => {
  await currentUser.click(await screen.findByRole("button", { name: actionLabel }));
  await currentUser.click(within(screen.getByRole("dialog")).getByRole("button", { name: actionLabel }));
};

/** Plays one order. The answers of actions leave out the customer, which is only included on request. */
function playAdminOrder(orderStatus: OrderStatus) {
  const orderState = { status: orderStatus };
  answerRequest("get", ORDER_PATH, () => HttpResponse.json(makeAdminOrder(orderState)));
  const actionRequests: Request[][] = [];
  for (const [actionName, newStatus] of Object.entries({
    ship: "shipped",
    deliver: "delivered",
    cancel: "canceled",
  } as const)) {
    actionRequests.push(
      answerRequest("post", `${ORDER_PATH}/${actionName}`, async () => {
        await delay(20);
        orderState.status = newStatus;
        return HttpResponse.json(makeOrder(orderState));
      }),
    );
  }
  return { orderState, countActions: () => actionRequests.flat().length };
}

beforeEach(() => {
  startAdminTestSession();
});

describe("the order list", () => {
  it("searches by text, status and days together, and keeps it in the address", async () => {
    const listRequests = answerRequest("get", ORDERS_PATH, {
      ...makeListPage(makeAdminOrder()),
      total_count: 1,
    });
    const { currentUser, getPageAddress } = renderAdminApp("/orders");
    expect(await screen.findByText("1 order")).toBeVisible();
    const orderTable = within(screen.getByRole("table"));
    expect(orderTable.getByRole("link", { name: "ORD-2612-0001" })).toHaveAttribute(
      "href",
      "/orders/order-1",
    );
    expect(orderTable.getByText(makeUser().email)).toBeVisible();

    await currentUser.type(screen.getByLabelText("Order or email"), "an@example.com");
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-05" } });
    fireEvent.change(screen.getByLabelText("Until"), { target: { value: "2026-12-05" } });
    await currentUser.click(screen.getByRole("button", { name: "Search" }));
    await currentUser.click(screen.getByRole("checkbox", { name: "Paid" }));
    expect(decodeURIComponent(getPageAddress())).toBe(
      "/orders?status=paid&q=an@example.com&from=2026-12-05&to=2026-12-05",
    );
    await waitFor(() =>
      expect(readQuery(listRequests.at(-1))).toEqual({
        q: "an@example.com",
        sort: "-created_at",
        "filter[status]": "paid",
        "filter[created_at][gte]": "2026-12-04T17:00:00Z",
        "filter[created_at][lte]": "2026-12-05T16:59:59Z",
        include: "customer",
        include_total: "true",
      }),
    );
  });

  it("sorts by total only within one market, and names the market of every order", async () => {
    const worldOrder = makeAdminOrder({
      id: "order-2",
      code: "ORD-ABROAD",
      market_code: "intl",
      currency: "USD",
      total: 1999,
    });
    const listRequests = answerRequest("get", ORDERS_PATH, makeListPage(makeAdminOrder(), worldOrder));
    const { currentUser, getPageAddress } = renderAdminApp("/orders");
    const worldRow = await screen.findByRole("row", { name: /ORD-ABROAD/ });
    expect(worldRow).toHaveTextContent("International");
    expect(worldRow).toHaveTextContent("$19.99");
    const sortField = screen.getByLabelText("Sort by");
    expect(within(sortField).getAllByRole("option")).toHaveLength(2);

    await currentUser.selectOptions(screen.getByLabelText("Market"), "International");
    expect(within(sortField).getAllByRole("option")).toHaveLength(4);
    await currentUser.selectOptions(sortField, "-total");
    expect(getPageAddress()).toBe("/orders?sort=-total&market=intl");
    await waitFor(() =>
      expect(readQuery(listRequests.at(-1))).toMatchObject({ market: "intl", sort: "-total" }),
    );

    await currentUser.selectOptions(screen.getByLabelText("Market"), "All markets");
    expect(getPageAddress()).toBe("/orders");
    expect(within(sortField).getAllByRole("option")).toHaveLength(2);
  });

  it("refuses an end before the start, without a request", async () => {
    const listRequests = answerRequest("get", ORDERS_PATH, makeListPage(makeAdminOrder()));
    const { currentUser } = renderAdminApp("/orders");
    await screen.findByRole("table");
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-05" } });
    fireEvent.change(screen.getByLabelText("Until"), { target: { value: "2026-12-04" } });
    await currentUser.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByLabelText("Until")).toHaveAccessibleDescription("This is before the first day");
    expect(listRequests).toHaveLength(1);
  });

  it("offers to clear the filters when nothing matches", async () => {
    answerRequest("get", ORDERS_PATH, makeListPage());
    const { currentUser, getPageAddress } = renderAdminApp("/orders?q=nothing");
    await currentUser.click(await screen.findByRole("button", { name: "Clear the filters" }));
    expect(getPageAddress()).toBe("/orders");
  });

  it("shows one customer's orders, and all again", async () => {
    const listRequests = answerRequest("get", ORDERS_PATH, makeListPage(makeAdminOrder()));
    answerRequest("get", ORDER_PATH, makeAdminOrder());
    const { currentUser, getPageAddress } = renderAdminApp("/orders/order-1");
    await currentUser.click(await screen.findByRole("link", { name: "All orders of this customer" }));
    await screen.findByRole("table");
    expect(readQuery(listRequests[0])["filter[user_id]"]).toBe("user-1");
    await currentUser.click(screen.getByRole("button", { name: "Show all customers" }));
    expect(getPageAddress()).toBe("/orders");
  });
});

describe("the order page", () => {
  it.each<[OrderStatus | "returned", string[]]>([
    ["pending_payment", ["Cancel the order"]],
    ["paid", ["Mark as shipped", "Cancel the order"]],
    ["shipped", ["Mark as delivered", "Cancel the order"]],
    ["delivered", []],
    ["canceled", []],
    ["returned", []],
  ])("offers what is possible in the status %s", async (orderStatus, offeredLabels) => {
    answerRequest("get", ORDER_PATH, makeAdminOrder({ status: orderStatus as Order["status"] }));
    renderAdminApp("/orders/order-1");
    await screen.findByRole("heading", { name: "Order ORD-2612-0001" });
    for (const actionLabel of ACTION_LABELS) {
      expect(screen.queryAllByRole("button", { name: actionLabel })).toHaveLength(
        offeredLabels.includes(actionLabel) ? 1 : 0,
      );
    }
  });

  it("shows the state, ZIP code and country of an address abroad", async () => {
    const { shipping_address: homeAddress } = makeAdminOrder();
    const shippingAddress = {
      ...homeAddress,
      city: "Provo",
      region: "UT",
      postal_code: "84601",
      country_code: "US",
    };
    answerRequest("get", ORDER_PATH, makeAdminOrder({ shipping_address: shippingAddress }));
    renderAdminApp("/orders/order-1");
    expect(await screen.findByText("Provo, UT, 84601")).toBeVisible();
    expect(screen.getByText("United States")).toBeVisible();
  });

  it("ships and then delivers, and keeps showing the customer", async () => {
    const { orderState } = playAdminOrder("paid");
    const { currentUser } = renderAdminApp("/orders/order-1");
    await confirmAction(currentUser, "Mark as shipped");
    await confirmAction(currentUser, "Mark as delivered");
    expect(await screen.findByText("Marked as delivered")).toBeVisible();
    expect(orderState.status).toBe("delivered");
    expect(screen.getByRole("heading", { name: "Customer" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Cancel the order" })).not.toBeInTheDocument();
  });

  it.each<[OrderStatus, RegExp]>([
    ["pending_payment", /^The products go back into stock/],
    ["paid", /^The products go back into stock/],
    ["shipped", /before they have really returned/],
  ])("cancels in the status %s", async (orderStatus, expectedText) => {
    const { orderState } = playAdminOrder(orderStatus);
    const { currentUser } = renderAdminApp("/orders/order-1");
    await currentUser.click(await screen.findByRole("button", { name: "Cancel the order" }));
    const questionDialog = within(screen.getByRole("dialog"));
    expect(questionDialog.getByText(expectedText)).toBeVisible();
    await currentUser.click(questionDialog.getByRole("button", { name: "Cancel the order" }));
    expect(await screen.findByText("The order is canceled")).toBeVisible();
    expect(orderState.status).toBe("canceled");
  });

  it("explains when somebody was faster, and shows the new status", async () => {
    const { orderState } = playAdminOrder("paid");
    answerRequest("post", `${ORDER_PATH}/ship`, () => {
      orderState.status = "canceled";
      return makeProblem(409, "invalid_state");
    });
    const { currentUser } = renderAdminApp("/orders/order-1");
    await confirmAction(currentUser, "Mark as shipped");
    expect(await screen.findByText(/has changed meanwhile/)).toBeVisible();
    expect(screen.getByText("Canceled")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Mark as shipped" })).not.toBeInTheDocument();
  });

  it("ships once with two quick clicks", async () => {
    const { countActions } = playAdminOrder("paid");
    const { currentUser } = renderAdminApp("/orders/order-1");
    await currentUser.click(await screen.findByRole("button", { name: "Mark as shipped" }));
    await currentUser.dblClick(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Mark as shipped" }),
    );
    expect(await screen.findByText("Marked as shipped")).toBeVisible();
    expect(countActions()).toBe(1);
  });

  it("shows a customer without a phone number", async () => {
    const { customer: orderCustomer } = makeAdminOrder();
    if (orderCustomer === undefined) throw new Error("The sample has a customer");
    answerRequest("get", ORDER_PATH, makeAdminOrder({ customer: { ...orderCustomer, phone: null } }));
    renderAdminApp("/orders/order-1");
    expect(await screen.findByText("No phone number")).toBeVisible();
  });

  it("says when the order does not exist", async () => {
    answerRequest("get", ORDER_PATH, () => makeProblem(404, "not_found"));
    renderAdminApp("/orders/order-9");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});

it("leads from the overview to each part", async () => {
  renderAdminApp("/");
  const overviewList = within(await screen.findByRole("main"));
  expect((await overviewList.findAllByRole("link")).map((partLink) => partLink.getAttribute("href"))).toEqual(
    ["/orders", "/users", "/products", "/categories", "/markets", "/changes"],
  );
});
