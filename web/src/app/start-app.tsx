import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { createQueryClient } from "@/shared/api/query-client";
import { MissingSettingError, readAppSettings } from "@/shared/settings/app-settings";
import { AppProviders } from "./AppProviders";
import { appRoutes } from "./app-routes";
import { WrongSettingPage } from "./pages/WrongSettingPage";

export function startApp(rootElement: HTMLElement, environmentMap: Record<string, unknown>) {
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
        <RouterProvider router={createBrowserRouter(appRoutes)} />
      </AppProviders>
    </StrictMode>,
  );
  return appRoot;
}
