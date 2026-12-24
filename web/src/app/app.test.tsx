import { act, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { findAccessibilityProblems } from "@/shared/testing/find-accessibility-problems";
import { answerRequest, makeListPage } from "@/shared/testing/fake-api";
import { renderApp } from "@/shared/testing/render-app";
import { CrashPage } from "./pages/CrashPage";
import { startApp } from "./start-app";

describe("the app", () => {
  beforeEach(() => {
    answerRequest("get", "/v1/categories", makeListPage());
    answerRequest("get", "/v1/products", makeListPage());
  });

  it("shows a page with a way home for an unknown address", async () => {
    renderApp("/nope");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/");
  });

  it("changes the language, and keeps it", async () => {
    const { currentUser, unmount } = renderApp("/nope");
    await currentUser.selectOptions(await screen.findByLabelText("Language"), "vi");
    expect(screen.getByRole("heading", { name: "Không tìm thấy trang" })).toBeVisible();
    expect(document.documentElement).toHaveAttribute("lang", "vi");
    unmount();
    renderApp("/nope");
    expect(await screen.findByRole("heading", { name: "Không tìm thấy trang" })).toBeVisible();
  });

  it("starts reading a new page at its content", async () => {
    const { currentUser, getPageAddress } = renderApp("/nope");
    await currentUser.click(await screen.findByRole("link", { name: "Go to the home page" }));
    expect(getPageAddress()).toBe("/");
    expect(screen.getByRole("main")).toHaveFocus();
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
    const appRoot = await act(async () => startApp(rootElement, {}, { appRoutes: [] }));
    expect(rootElement).toHaveTextContent("VITE_API_URL is not set");
    act(() => appRoot.unmount());
    rootElement.remove();
  });

  it("has no accessibility problems in the shared components", async () => {
    const { container, currentUser } = renderApp("/dev/components");
    await currentUser.click(await screen.findByRole("button", { name: "Open the dialog" }));
    expect(await findAccessibilityProblems(container)).toEqual([]);
  });
});
