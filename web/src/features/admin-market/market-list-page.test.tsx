import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse } from "msw";
import type { AdminMarket } from "@/shared/api/contract-models";
import { defaultLanguage } from "@/shared/language/language-code";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { findAccessibilityProblems } from "@/shared/testing/find-accessibility-problems";
import { renderAdminApp, startAdminTestSession } from "@/shared/testing/render-admin-app";
import { ADMIN_MARKETS } from "@/shared/testing/sample-shop";

const MARKET_PATH = "/v1/admin/markets/:marketCode";
type CurrentUser = ReturnType<typeof renderAdminApp>["currentUser"];

/** Plays the markets like the API: a new default ends the old one. */
function playMarkets(startItems: AdminMarket[] = ADMIN_MARKETS) {
  let marketItems = startItems;
  answerRequest("get", "/v1/admin/markets", () => HttpResponse.json(makeListPage(...marketItems)));
  return answerRequest("patch", MARKET_PATH, async ({ request: changeRequest, params: { marketCode } }) => {
    const changedPart = (await changeRequest.clone().json()) as Partial<AdminMarket>;
    marketItems = marketItems.map((market) =>
      market.code === marketCode
        ? { ...market, ...changedPart }
        : { ...market, is_default: market.is_default && changedPart.is_default !== true },
    );
    return HttpResponse.json(marketItems.find((market) => market.code === marketCode));
  });
}

const findPart = async (marketName: string) =>
  within(await screen.findByRole("region", { name: marketName }));

async function runStep(currentUser: CurrentUser, stepLabel: string) {
  await currentUser.click(await screen.findByRole("button", { name: stepLabel }));
  const stepDialog = within(screen.getByRole("dialog"));
  const explanation = screen.getByRole("dialog").textContent;
  await currentUser.click(stepDialog.getByRole("button", { name: stepLabel }));
  return explanation;
}

beforeEach(() => {
  startAdminTestSession();
});

it("shows what each market is, and that the default one cannot be closed", async () => {
  playMarkets();
  const { container } = renderAdminApp("/markets");
  const vietnamPart = await findPart("Việt Nam");
  expect(vietnamPart.getByText("Default")).toBeVisible();
  expect(vietnamPart.getByText("VND (₫)")).toBeVisible();
  expect(vietnamPart.getByText("Vietnam")).toBeVisible();
  expect(vietnamPart.queryByRole("button", { name: /^Close/ })).not.toBeInTheDocument();
  const worldPart = await findPart("International");
  expect(worldPart.getByText("USD ($)")).toBeVisible();
  expect(worldPart.getByText("All countries without an open market of their own")).toBeVisible();
  expect(await findAccessibilityProblems(container)).toEqual([]);
});

it("explains who sees a difference before it changes the default", async () => {
  const changeRequests = playMarkets();
  const { currentUser } = renderAdminApp("/markets");
  const explanation = await runStep(currentUser, "Make International the default");
  expect(explanation).toContain("Everybody else stays in their market");
  expect(await screen.findByText("International is now the default market")).toBeVisible();
  expect(await changeRequests[0]?.json()).toEqual({ is_default: true });
  expect(defaultLanguage.readText()).toBe("en");
  expect((await findPart("International")).getByText("Default")).toBeVisible();
  expect(await screen.findByRole("button", { name: "Make Việt Nam the default" })).toBeVisible();
});

it("shows how many names are missing, and leads to them", async () => {
  playMarkets();
  answerRequest("patch", MARKET_PATH, () =>
    makeProblem(409, "names_missing", { fieldCodes: { categories: "missing_name" } }),
  );
  answerRequest("get", "/v1/admin/categories", makeListPage());
  const { currentUser, getPageAddress } = renderAdminApp("/markets");
  await runStep(currentUser, "Make International the default");
  expect(await screen.findByRole("alert")).toHaveTextContent("categories is missing_name");
  await currentUser.click(screen.getByRole("link", { name: "Show the categories" }));
  await waitFor(() => expect(getPageAddress()).toBe("/categories?missing=en"));
});

it("closes a market and opens it again", async () => {
  const changeRequests = playMarkets();
  const { currentUser } = renderAdminApp("/markets");
  expect(await runStep(currentUser, "Close International")).toContain("Their carts wait");
  expect(await (await findPart("International")).findByText("Closed")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Make International the default" })).not.toBeInTheDocument();
  await runStep(currentUser, "Open International");
  expect(await (await findPart("International")).findByText("Open")).toBeVisible();
  expect(await changeRequests[0]?.json()).toEqual({ is_active: false });
  expect(await changeRequests[1]?.json()).toEqual({ is_active: true });
});

it("explains when another admin has just made it the default", async () => {
  playMarkets();
  answerRequest("patch", MARKET_PATH, () => makeProblem(409, "invalid_state"));
  const { currentUser } = renderAdminApp("/markets");
  await runStep(currentUser, "Close International");
  expect(await within(screen.getByRole("dialog")).findByRole("alert")).toBeVisible();
});

it("saves the name and the position", async () => {
  const changeRequests = playMarkets();
  const { currentUser } = renderAdminApp("/markets");
  const worldPart = await findPart("International");
  const nameField = worldPart.getByLabelText("Name");
  await currentUser.clear(nameField);
  await currentUser.click(worldPart.getByRole("button", { name: "Save: International" }));
  expect(nameField).toBeInvalid();
  await currentUser.type(nameField, " World ");
  await currentUser.clear(worldPart.getByLabelText("Position"));
  await currentUser.type(worldPart.getByLabelText("Position"), "5");
  expect(worldPart.getByText("Not saved yet")).toBeVisible();
  await currentUser.click(worldPart.getByRole("button", { name: "Save: International" }));
  expect(await screen.findByText("Saved: World")).toBeVisible();
  expect(changeRequests).toHaveLength(1);
  expect(await changeRequests[0]?.json()).toEqual({ name: "World", position: 5 });
  expect(await screen.findByRole("region", { name: "World" })).toBeVisible();
  expect(screen.queryByText("Not saved yet")).not.toBeInTheDocument();
});
