import "./app/app-styles.css";
import { ShopEffects } from "./app/ShopEffects";
import { hasShopPage, shopRoutes } from "./app/shop-routes";
import { startApp } from "./app/start-app";
import { prepareMarket } from "./shared/market/prepare-market";

const rootElement = document.getElementById("app-root");
if (rootElement === null) throw new Error("index.html has no #app-root");
void startApp(rootElement, import.meta.env, {
  appRoutes: shopRoutes,
  AppEffects: ShopEffects,
  prepareApp: () => prepareMarket(hasShopPage),
});
