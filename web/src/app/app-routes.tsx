import type { RouteObject } from "react-router";
import { CrashPage } from "./pages/CrashPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { StartPage } from "./pages/StartPage";

/** Every page of the app. Pages of a feature are loaded on demand with `lazy`. */
export const appRoutes: RouteObject[] = [
  {
    ErrorBoundary: CrashPage,
    children: [
      { path: "/", Component: StartPage },
      { path: "*", Component: NotFoundPage },
    ],
  },
];
