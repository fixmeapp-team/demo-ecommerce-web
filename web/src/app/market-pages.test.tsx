import { act, screen, waitFor } from "@testing-library/react";
import { openAddress } from "@/shared/market/open-address";
import { chosenMarket } from "@/shared/market/current-market";
import { prepareMarket } from "@/shared/market/prepare-market";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { renderApp } from "@/shared/testing/render-app";
import { SAMPLE_MARKETS, VIETNAM_MARKET } from "@/shared/testing/sample-shop";
import { shopRoutes } from "./shop-routes";
import { startApp } from "./start-app";

vi.mock("@/shared/market/open-address", () => ({ openAddress: vi.fn<(newAddress: string) => void>() }));

beforeEach(() => {
  answerRequest("get", "/v1/categories", makeListPage());
  answerRequest("get", "/v1/products", makeListPage());
});

it("switches the market on the same page, with the search but without prices", async () => {
  const { currentUser } = renderApp("/products?q=loa&min_price=1999&sort=price");
  const marketSwitch = await screen.findByLabelText("Country, language and currency");
  expect(marketSwitch).toHaveDisplayValue("International · English · $");
  await currentUser.selectOptions(marketSwitch, "Việt Nam · Tiếng Việt · ₫");
  expect(openAddress).toHaveBeenCalledWith("/vn/products?q=loa&sort=price");
  expect(chosenMarket.readText()).toBe("vn");
});

it("tells browsers and search engines the language, also of the other markets", async () => {
  renderApp("/products", VIETNAM_MARKET);
  await waitFor(() => expect(document.documentElement).toHaveAttribute("lang", "vi"));
  const alternateLinks = [...document.head.querySelectorAll('link[rel="alternate"]')];
  expect(
    alternateLinks.map((linkTag) => [linkTag.getAttribute("hreflang"), linkTag.getAttribute("href")]),
  ).toEqual([
    ["vi-VN", "http://localhost:3000/vn/products"],
    ["en-US", "http://localhost:3000/intl/products"],
    ["x-default", "http://localhost:3000/products"],
  ]);
});

it("offers to try again when the markets cannot be read", async () => {
  answerRequest("get", "/v1/markets", () => makeProblem(500, "internal_error"));
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["en"]);
  window.history.replaceState(null, "", "/xx/products");
  const rootElement = document.body.appendChild(document.createElement("div"));
  const appRoot = await act(async () =>
    startApp(
      rootElement,
      { VITE_API_URL: "http://api.test" },
      { appRoutes: shopRoutes, prepareApp: prepareMarket },
    ),
  );
  const retryButton = screen.getByRole("button", { name: "Try again" });
  answerRequest("get", "/v1/markets", { items: SAMPLE_MARKETS });
  act(() => retryButton.click());
  // No market is called "xx", so it is an unknown page of the visitor's market.
  expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/intl");
  act(() => appRoot.unmount());
  rootElement.remove();
  window.history.replaceState(null, "", "/");
});
