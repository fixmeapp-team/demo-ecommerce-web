import { act, screen, waitFor } from "@testing-library/react";
import { openAddress } from "@/shared/market/open-address";
import { chosenMarket } from "@/shared/market/current-market";
import { prepareMarket } from "@/shared/market/prepare-market";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { findAccessibilityProblems } from "@/shared/testing/find-accessibility-problems";
import { renderApp } from "@/shared/testing/render-app";
import { SAMPLE_MARKETS, VIETNAM_MARKET } from "@/shared/testing/sample-shop";
import { hasShopPage, shopRoutes } from "./shop-routes";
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

/** Starts the real shop at an address, outside of any test helper. */
async function openRealShop(fullAddress: string) {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["en"]);
  window.history.replaceState(null, "", fullAddress);
  const rootElement = document.body.appendChild(document.createElement("div"));
  const appRoot = await act(async () =>
    startApp(
      rootElement,
      { VITE_API_URL: "http://api.test" },
      { appRoutes: shopRoutes, prepareApp: () => prepareMarket(hasShopPage) },
    ),
  );
  onTestFinished(() => {
    act(() => appRoot.unmount());
    rootElement.remove();
    window.history.replaceState(null, "", "/");
  });
  return rootElement;
}

it("offers to try again when the markets cannot be read", async () => {
  answerRequest("get", "/v1/markets", () => makeProblem(500, "internal_error"));
  await openRealShop("/xx/nothing");
  const retryButton = screen.getByRole("button", { name: "Try again" });
  answerRequest("get", "/v1/markets", { items: SAMPLE_MARKETS });
  act(() => retryButton.click());
  expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/intl");
});

it("explains the address of a closed market, and leads to the same page in the others", async () => {
  answerRequest("get", "/v1/markets", { items: [VIETNAM_MARKET] });
  const rootElement = await openRealShop("/intl/products/product-1?min_price=5");
  expect(screen.getByRole("heading", { name: "This shop is not open" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Go to the shop “Việt Nam”" })).toHaveAttribute(
    "href",
    "/vn/products/product-1",
  );
  expect(document.title).toBe("This shop is not open");
  expect(await findAccessibilityProblems(rootElement)).toEqual([]);
});

it("says what to do when the market is closed while the shop is open", async () => {
  answerRequest("get", "/v1/products", () => makeProblem(400, "unknown_market"));
  renderApp("/products");
  expect(await screen.findByText(/This shop has just been closed\. Reload the page/)).toBeVisible();
});
