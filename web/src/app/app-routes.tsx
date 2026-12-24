import type { RouteObject } from "react-router";
import { RequireSignIn } from "@/features/account/RequireSignIn";
import { CartPage } from "@/features/cart/CartPage";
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
          {
            path: "/admin/orders",
            lazy: async () => ({
              Component: (await import("@/features/admin-order/AdminOrderListPage")).AdminOrderListPage,
            }),
          },
          {
            path: "/admin/orders/:orderId",
            lazy: async () => ({
              Component: (await import("@/features/admin-order/AdminOrderPage")).AdminOrderPage,
            }),
          },
          {
            path: "/admin/products",
            lazy: async () => ({
              Component: (await import("@/features/admin-catalog/AdminProductListPage")).AdminProductListPage,
            }),
          },
          {
            path: "/admin/products/new",
            lazy: async () => ({
              Component: (await import("@/features/admin-catalog/AdminProductPage")).NewProductPage,
            }),
          },
          {
            path: "/admin/products/:productId",
            lazy: async () => ({
              Component: (await import("@/features/admin-catalog/AdminProductPage")).EditProductPage,
            }),
          },
          {
            path: "/admin/categories",
            lazy: async () => ({
              Component: (await import("@/features/admin-catalog/CategoryListPage")).CategoryListPage,
            }),
          },
          {
            path: "/admin/categories/new",
            lazy: async () => ({
              Component: (await import("@/features/admin-catalog/AdminCategoryPage")).AdminCategoryPage,
            }),
          },
          {
            path: "/admin/categories/:categoryId",
            lazy: async () => ({
              Component: (await import("@/features/admin-catalog/AdminCategoryPage")).AdminCategoryPage,
            }),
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
          { path: "/cart", Component: CartPage },
          {
            path: "/sign-in",
            lazy: async () => ({ Component: (await import("@/features/account/SignInPage")).SignInPage }),
          },
          {
            path: "/sign-up",
            lazy: async () => ({ Component: (await import("@/features/account/SignUpPage")).SignUpPage }),
          },
          {
            Component: RequireSignIn,
            children: [
              {
                path: "/checkout",
                lazy: async () => ({
                  Component: (await import("@/features/order/CheckoutPage")).CheckoutPage,
                }),
              },
              {
                path: "/orders",
                lazy: async () => ({
                  Component: (await import("@/features/order/OrderListPage")).OrderListPage,
                }),
              },
              {
                path: "/orders/:orderId",
                lazy: async () => ({ Component: (await import("@/features/order/OrderPage")).OrderPage }),
              },
              {
                path: "/orders/:orderId/pay",
                lazy: async () => ({ Component: (await import("@/features/order/PaymentPage")).PaymentPage }),
              },
              {
                path: "/account",
                lazy: async () => ({
                  Component: (await import("@/features/account/ProfilePage")).ProfilePage,
                }),
              },
            ],
          },
          ...developerRoutes,
          { path: "*", Component: NotFoundMessage },
        ],
      },
    ],
  },
];
