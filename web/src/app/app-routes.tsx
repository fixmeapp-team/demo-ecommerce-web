import type { RouteObject } from "react-router";
import { AdminLayout } from "./layouts/AdminLayout";
import { StorefrontLayout } from "./layouts/StorefrontLayout";
import { CrashPage } from "./pages/CrashPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { StartPage } from "./pages/StartPage";

const developerRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      {
        path: "/dev/components",
        lazy: async () => ({ Component: (await import("./pages/ComponentPage")).ComponentPage }),
      },
    ]
  : [];

/** Every page of the app. Admin pages load on demand, so that customers do not download them. */
export const appRoutes: RouteObject[] = [
  {
    ErrorBoundary: CrashPage,
    HydrateFallback: () => null,
    children: [
      {
        Component: AdminLayout,
        children: [
          {
            path: "/admin",
            lazy: async () => ({ Component: (await import("@/features/admin/DashboardPage")).DashboardPage }),
          },
        ],
      },
      {
        Component: StorefrontLayout,
        children: [
          { path: "/", Component: StartPage },
          ...developerRoutes,
          { path: "*", Component: NotFoundPage },
        ],
      },
    ],
  },
];
