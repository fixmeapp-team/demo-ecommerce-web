import { ShopEffects } from "@/app/ShopEffects";
import { shopRoutes } from "@/app/shop-routes";
import { renderRoutes } from "./render-routes";

/** Opens the whole shop at an address. */
export const renderApp = (pageAddress = "/") => renderRoutes(shopRoutes, pageAddress, ShopEffects);
