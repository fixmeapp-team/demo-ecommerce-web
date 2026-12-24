import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { AppProviders } from "@/app/AppProviders";
import { appRoutes } from "@/app/app-routes";
import { createQueryClient } from "@/shared/api/query-client";

/** Opens the whole app at an address, as a user would. Retries do not wait. */
export function renderApp(pageAddress = "/") {
  const pageRouter = createMemoryRouter(appRoutes, { initialEntries: [pageAddress] });
  const renderResult = render(
    <AppProviders queryClient={createQueryClient(0)}>
      <RouterProvider router={pageRouter} />
    </AppProviders>,
  );
  return {
    ...renderResult,
    currentUser: userEvent.setup(),
    /** Path and query of the page now. */
    getPageAddress: () => pageRouter.state.location.pathname + pageRouter.state.location.search,
    goToAddress: (newAddress: string) => pageRouter.navigate(newAddress),
  };
}
