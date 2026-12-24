import { act, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { appRoutes } from "./app-routes";
import { CrashPage } from "./pages/CrashPage";
import { startApp } from "./start-app";

function renderAddress(pageAddress: string) {
  render(<RouterProvider router={createMemoryRouter(appRoutes, { initialEntries: [pageAddress] })} />);
}

describe("the app", () => {
  it("shows the start page", async () => {
    renderAddress("/");
    expect(await screen.findByRole("heading", { name: "Demo Shop" })).toBeVisible();
  });

  it("shows a page with a way home for an unknown address", async () => {
    renderAddress("/nope");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/");
  });

  it("shows an error page when a page crashes", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const CrashingPage = () => {
      throw new Error("Broken");
    };
    const pageRouter = createMemoryRouter([{ path: "/", Component: CrashingPage, ErrorBoundary: CrashPage }]);
    render(<RouterProvider router={pageRouter} />);
    expect(await screen.findByRole("button", { name: "Reload the page" })).toBeVisible();
  });

  it("names the setting that is missing instead of starting", async () => {
    const rootElement = document.body.appendChild(document.createElement("div"));
    const appRoot = await act(async () => startApp(rootElement, {}));
    expect(rootElement).toHaveTextContent("VITE_API_URL is not set");
    act(() => appRoot.unmount());
  });
});
