import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentType } from "react";
import { createMemoryRouter, RouterProvider, type RouteObject } from "react-router";
import { AppProviders } from "@/app/AppProviders";
import { createQueryClient } from "@/shared/api/query-client";

/** Opens pages at an address, as a user would. Retries do not wait. */
export function renderRoutes(appRoutes: RouteObject[], pageAddress: string, AppEffects?: ComponentType) {
  const pageRouter = createMemoryRouter(appRoutes, { initialEntries: [pageAddress] });
  const renderResult = render(
    <AppProviders queryClient={createQueryClient(0)}>
      {AppEffects && <AppEffects />}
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
