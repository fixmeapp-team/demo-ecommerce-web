import type { ComponentType } from "react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider, type RouteObject } from "react-router";
import { createQueryClient } from "@/shared/api/query-client";
import { MissingSettingError, readAppSettings } from "@/shared/settings/app-settings";
import { AppProviders } from "./AppProviders";
import { WrongSettingPage } from "./pages/WrongSettingPage";

/** What is different between the shop and the admin app. */
export type AppDefinition = { appRoutes: RouteObject[]; AppEffects?: ComponentType };

export function startApp(
  rootElement: HTMLElement,
  environmentMap: Record<string, unknown>,
  { appRoutes, AppEffects }: AppDefinition,
) {
  const appRoot = createRoot(rootElement);
  try {
    readAppSettings(environmentMap);
  } catch (settingError) {
    if (!(settingError instanceof MissingSettingError)) throw settingError;
    appRoot.render(<WrongSettingPage problemText={settingError.message} />);
    return appRoot;
  }
  appRoot.render(
    <StrictMode>
      <AppProviders queryClient={createQueryClient()}>
        {AppEffects && <AppEffects />}
        <RouterProvider router={createBrowserRouter(appRoutes)} />
      </AppProviders>
    </StrictMode>,
  );
  return appRoot;
}
