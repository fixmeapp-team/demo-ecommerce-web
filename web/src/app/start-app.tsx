import type { ComponentType } from "react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider, type RouteObject } from "react-router";
import { createQueryClient } from "@/shared/api/query-client";
import { ClosedMarketError } from "@/shared/market/closed-market";
import { MissingSettingError, readAppSettings } from "@/shared/settings/app-settings";
import { AppProviders } from "./AppProviders";
import { ClosedMarketPage } from "./pages/ClosedMarketPage";
import { StartProblemPage } from "./pages/StartProblemPage";
import { WrongSettingPage } from "./pages/WrongSettingPage";

/** What is different between the shop and the admin app. */
export type AppDefinition = {
  appRoutes: RouteObject[];
  AppEffects?: ComponentType;
  /** What must be known before the first page. Returns what every address of the app begins with. */
  prepareApp: () => Promise<string>;
};

export async function startApp(
  rootElement: HTMLElement,
  environmentMap: Record<string, unknown>,
  { appRoutes, AppEffects, prepareApp }: AppDefinition,
) {
  const appRoot = createRoot(rootElement);
  try {
    readAppSettings(environmentMap);
  } catch (settingError) {
    if (!(settingError instanceof MissingSettingError)) throw settingError;
    appRoot.render(<WrongSettingPage problemText={settingError.message} />);
    return appRoot;
  }

  const openApp = async (): Promise<void> => {
    let basePath: string;
    try {
      basePath = await prepareApp();
    } catch (thrownError) {
      appRoot.render(
        thrownError instanceof ClosedMarketError ? (
          <ClosedMarketPage closedMarket={thrownError} />
        ) : (
          <StartProblemPage problem={thrownError} onRetry={() => void openApp()} />
        ),
      );
      return;
    }
    appRoot.render(
      <StrictMode>
        <AppProviders queryClient={createQueryClient()}>
          {AppEffects && <AppEffects />}
          <RouterProvider router={createBrowserRouter(appRoutes, { basename: basePath })} />
        </AppProviders>
      </StrictMode>,
    );
  };
  await openApp();
  return appRoot;
}
