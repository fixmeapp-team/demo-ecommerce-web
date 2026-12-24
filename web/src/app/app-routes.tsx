import type { RouteObject } from "react-router";
import { CategoryPage } from "@/features/catalog/CategoryPage";
import { HomePage } from "@/features/catalog/HomePage";
import { ProductListPage } from "@/features/catalog/ProductListPage";
import { ProductPage } from "@/features/catalog/ProductPage";
import { NotFoundMessage } from "@/shared/components/NotFoundMessage";
import { AdminLayout } from "./layouts/AdminLayout";
import { StorefrontLayout } from "./layouts/StorefrontLayout";
import { CrashPage } from "./pages/CrashPage";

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
          { path: "/", Component: HomePage },
          { path: "/products", Component: ProductListPage },
          { path: "/products/:productId", Component: ProductPage },
          { path: "/categories/:categorySlug", Component: CategoryPage },
          ...developerRoutes,
          { path: "*", Component: NotFoundMessage },
        ],
      },
    ],
  },
];
