import { screen, waitFor, within } from "@testing-library/react";
import { delay, HttpResponse } from "msw";
import type { Order } from "@/shared/api/contract-models";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { renderApp } from "@/shared/testing/render-app";
import { makeOrder, VIETNAM_MARKET } from "@/shared/testing/sample-shop";
import { startTestSession } from "@/shared/testing/start-test-session";

const ORDERS_PATH = "/v1/me/orders";
const ORDER_PATH = "/v1/me/orders/:orderId";
const paidOrder = makeOrder({ status: "paid", paid_at: "2026-12-05T08:35:00Z" });
const shippedOrder = { ...paidOrder, status: "shipped" as const, shipped_at: "2026-12-06T08:00:00Z" };

const readQuery = (apiRequest: Request | undefined) =>
  Object.fromEntries(new URL(apiRequest?.url ?? "http://none").searchParams);

beforeEach(() => {
  answerRequest("get", "/v1/categories", makeListPage());
  startTestSession();
});

describe("the order list", () => {
  it("shows code, date, total and status, newest first", async () => {
    const listRequests = answerRequest(
      "get",
      ORDERS_PATH,
      makeListPage(makeOrder({ id: "order-2", code: "ORD-2612-0002" }), paidOrder),
    );
    renderApp("/orders");
    const orderLink = await screen.findByRole("link", { name: "ORD-2612-0002" });
    expect(orderLink).toHaveAttribute("href", "/orders/order-2");
    const orderRow = within(orderLink.closest("li") as HTMLElement);
    expect(orderRow.getByText("Waiting for payment")).toBeVisible();
    expect(orderRow.getByText(/200,000/)).toBeVisible();
    expect(orderRow.getByText(/December 5, 2026/)).toBeVisible();
    expect(readQuery(listRequests[0])).toEqual({ sort: "-created_at" });
  });

  it("has the orders of both markets, each in its own currency", async () => {
    const worldOrder = makeOrder({ id: "order-2", market_code: "intl", currency: "USD", total: 3998 });
    answerRequest("get", ORDERS_PATH, makeListPage(worldOrder, paidOrder));
    renderApp("/orders", VIETNAM_MARKET);
    expect(await screen.findByText(/^39,98\s\$$/)).toBeVisible();
    expect(screen.getByText(/^200\.000\s₫$/)).toBeVisible();
  });

  it("leads new customers to the shop", async () => {
    answerRequest("get", ORDERS_PATH, makeListPage());
    renderApp("/orders");
    expect(await screen.findByText("You have no orders yet")).toBeVisible();
    expect(screen.getByRole("link", { name: "See all products" })).toHaveAttribute("href", "/products");
  });

  it("filters by one status, two and none, and keeps it in the address", async () => {
    const listRequests = answerRequest("get", ORDERS_PATH, makeListPage());
    const { currentUser, getPageAddress } = renderApp("/orders?status=paid,nonsense");
    expect(await screen.findByText("No orders match")).toBeVisible();
    expect(readQuery(listRequests[0])).toEqual({ sort: "-created_at", "filter[status]": "paid" });
    await currentUser.click(screen.getByRole("checkbox", { name: "Canceled" }));
    expect(decodeURIComponent(getPageAddress())).toBe("/orders?status=paid,canceled");
    await waitFor(() => expect(readQuery(listRequests[1])["filter[status]"]).toBe("paid,canceled"));
    await currentUser.click(await screen.findByRole("button", { name: "Clear the filters" }));
    expect(getPageAddress()).toBe("/orders");
    await waitFor(() => expect(readQuery(listRequests[2])).toEqual({ sort: "-created_at" }));
  });

  it("sorts by total", async () => {
    const listRequests = answerRequest("get", ORDERS_PATH, makeListPage(paidOrder));
    const { currentUser, getPageAddress } = renderApp("/orders");
    await currentUser.selectOptions(await screen.findByLabelText("Sort by"), "-total");
    expect(getPageAddress()).toBe("/orders?sort=-total");
    await waitFor(() => expect(readQuery(listRequests.at(-1)).sort).toBe("-total"));
  });
});

describe("the order page", () => {
  const paidAt = { paid_at: "2026-12-05T08:35:00Z" };
  const shippedAt = { ...paidAt, shipped_at: "2026-12-06T08:00:00Z" };
  const deliveredAt = { ...shippedAt, delivered_at: "2026-12-07T08:00:00Z" };
  const canceledAt = { canceled_at: "2026-12-05T09:00:00Z" };

  it.each<[string, Partial<Order>, string[], string[]]>([
    ["pending_payment", {}, ["Placed", "Paid", "Shipped", "Delivered"], ["Pay now", "Cancel the order"]],
    ["paid", paidAt, ["Placed", "Paid", "Shipped", "Delivered"], ["Cancel the order"]],
    ["shipped", shippedAt, ["Placed", "Paid", "Shipped", "Delivered"], []],
    ["delivered", deliveredAt, ["Placed", "Paid", "Shipped", "Delivered"], []],
    ["canceled", { ...paidAt, ...canceledAt }, ["Placed", "Paid", "Canceled"], []],
    ["returned", deliveredAt, ["Placed", "Paid", "Shipped", "Delivered"], []],
  ])(
    "shows the steps and actions of the status %s",
    async (orderStatus, changedPart, stepLabels, actionLabels) => {
      answerRequest("get", ORDER_PATH, makeOrder({ ...changedPart, status: orderStatus as Order["status"] }));
      renderApp("/orders/order-1");
      const timelineSection = (await screen.findByRole("heading", { name: "Progress" })).closest("section");
      const stepItems = within(timelineSection as HTMLElement).getAllByRole("listitem");
      expect(stepItems.map((stepItem) => stepItem.querySelector("p")?.textContent)).toEqual(stepLabels);
      for (const actionLabel of ["Pay now", "Cancel the order"]) {
        expect(screen.queryAllByText(actionLabel)).toHaveLength(actionLabels.includes(actionLabel) ? 1 : 0);
      }
      if (orderStatus === "returned") expect(screen.getByText("returned")).toBeVisible();
    },
  );

  it("shows the names and prices of the order, without a link to the product", async () => {
    answerRequest("get", ORDER_PATH, paidOrder);
    renderApp("/orders/order-1");
    expect(await screen.findByText("Speaker")).toBeVisible();
    expect(screen.queryByRole("link", { name: /Speaker/ })).not.toBeInTheDocument();
    expect(screen.getByText(/100,000/)).toBeVisible();
    expect(screen.getByText("12 Lý Tự Trọng")).toBeVisible();
    expect(screen.getByText("0901 234 567")).toBeVisible();
  });

  it("cancels once, also with two quick clicks, and only after the question", async () => {
    answerRequest("get", ORDER_PATH, paidOrder);
    const cancelRequests = answerRequest("post", `${ORDER_PATH}/cancel`, async () => {
      await delay(30);
      return HttpResponse.json({ ...paidOrder, status: "canceled", canceled_at: "2026-12-05T09:00:00Z" });
    });
    const { currentUser } = renderApp("/orders/order-1");
    const cancelButton = await screen.findByRole("button", { name: "Cancel the order" });
    await currentUser.click(cancelButton);
    expect(within(screen.getByRole("dialog")).getByText(/nothing to pay back/)).toBeVisible();
    await currentUser.click(screen.getByRole("button", { name: "Go back" }));
    expect(cancelRequests).toHaveLength(0);
    await currentUser.click(cancelButton);
    await currentUser.dblClick(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel the order" }),
    );
    expect(await screen.findByText("The order is canceled")).toBeVisible();
    expect(screen.getByText(/This order was canceled/)).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(cancelRequests).toHaveLength(1);
  });

  it("shows the new status when it was shipped meanwhile", async () => {
    answerRequest("get", ORDER_PATH, paidOrder);
    answerRequest("post", `${ORDER_PATH}/cancel`, () => {
      answerRequest("get", ORDER_PATH, shippedOrder);
      return makeProblem(409, "invalid_state");
    });
    const { currentUser } = renderApp("/orders/order-1");
    await currentUser.click(await screen.findByRole("button", { name: "Cancel the order" }));
    await currentUser.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel the order" }),
    );
    expect(await screen.findByText(/has changed meanwhile/)).toBeVisible();
    expect(screen.getByText("On its way")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Cancel the order" })).not.toBeInTheDocument();
  });

  it("does not show the order of somebody else", async () => {
    answerRequest("get", ORDER_PATH, () => makeProblem(404, "not_found"));
    renderApp("/orders/order-9");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});
