import type { RouteObject } from "react-router";
import { NotFoundMessage } from "@/shared/components/NotFoundMessage";
import { AdminLayout } from "./layouts/AdminLayout";
import { CrashPage } from "./pages/CrashPage";

/** Every page of the admin app. All of them need a session, which AdminLayout asks for. */
export const adminRoutes: RouteObject[] = [
  {
    ErrorBoundary: CrashPage,
    HydrateFallback: () => null,
    children: [
      {
        Component: AdminLayout,
        children: [
          {
            path: "/",
            lazy: async () => ({ Component: (await import("@/features/admin/DashboardPage")).DashboardPage }),
          },
          {
            path: "/orders",
            lazy: async () => ({
              Component: (await import("@/features/admin-order/AdminOrderListPage")).AdminOrderListPage,
            }),
          },
          {
            path: "/orders/:orderId",
            lazy: async () => ({
              Component: (await import("@/features/admin-order/AdminOrderPage")).AdminOrderPage,
            }),
          },
          {
            path: "/users",
            lazy: async () => ({
              Component: (await import("@/features/admin-user/AdminUserListPage")).AdminUserListPage,
            }),
          },
          {
            path: "/users/:userId",
            lazy: async () => ({
              Component: (await import("@/features/admin-user/AdminUserPage")).AdminUserPage,
            }),
          },
          {
            path: "/products",
            lazy: async () => ({
              Component: (await import("@/features/admin-catalog/AdminProductListPage")).AdminProductListPage,
            }),
          },
          {
            path: "/products/new",
            lazy: async () => ({
              Component: (await import("@/features/admin-catalog/AdminProductPage")).NewProductPage,
            }),
          },
          {
            path: "/products/:productId",
            lazy: async () => ({
              Component: (await import("@/features/admin-catalog/AdminProductPage")).EditProductPage,
            }),
          },
          {
            path: "/categories",
            lazy: async () => ({
              Component: (await import("@/features/admin-catalog/CategoryListPage")).CategoryListPage,
            }),
          },
          {
            path: "/categories/new",
            lazy: async () => ({
              Component: (await import("@/features/admin-catalog/AdminCategoryPage")).AdminCategoryPage,
            }),
          },
          {
            path: "/categories/:categoryId",
            lazy: async () => ({
              Component: (await import("@/features/admin-catalog/AdminCategoryPage")).AdminCategoryPage,
            }),
          },
          {
            path: "/markets",
            lazy: async () => ({
              Component: (await import("@/features/admin-market/MarketListPage")).MarketListPage,
            }),
          },
          {
            path: "/changes",
            lazy: async () => ({
              Component: (await import("@/features/admin-change/ChangeLogPage")).ChangeLogPage,
            }),
          },
          { path: "*", Component: NotFoundMessage },
        ],
      },
    ],
  },
];
