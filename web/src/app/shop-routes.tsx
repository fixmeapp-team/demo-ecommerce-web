import { matchRoutes, type RouteObject } from "react-router";
import { RequireSignIn } from "@/features/account/RequireSignIn";
import { CartPage } from "@/features/cart/CartPage";
import { CategoryPage } from "@/features/catalog/CategoryPage";
import { HomePage } from "@/features/catalog/HomePage";
import { ProductListPage } from "@/features/catalog/ProductListPage";
import { ProductPage } from "@/features/catalog/ProductPage";
import { NotFoundMessage } from "@/shared/components/NotFoundMessage";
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

/** Every page of the shop. */
export const shopRoutes: RouteObject[] = [
  {
    ErrorBoundary: CrashPage,
    HydrateFallback: () => null,
    children: [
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

/** Whether this is the address of a page, without a market before it. */
export const hasShopPage = (pagePath: string): boolean =>
  matchRoutes(shopRoutes, pagePath)?.at(-1)?.route.path !== "*";
