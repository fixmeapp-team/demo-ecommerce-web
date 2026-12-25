import { ShopEffects } from "@/app/ShopEffects";
import { shopRoutes } from "@/app/shop-routes";
import type { Market } from "@/shared/api/contract-models";
import { setCurrentMarket } from "@/shared/market/current-market";
import { renderRoutes } from "./render-routes";
import { SAMPLE_MARKETS, WORLD_MARKET } from "./sample-shop";

/** Opens the whole shop at an address of a market. The address itself does not name the market. */
export function renderApp(pageAddress = "/", currentMarket: Market = WORLD_MARKET) {
  setCurrentMarket(currentMarket, SAMPLE_MARKETS);
  return renderRoutes(shopRoutes, pageAddress, ShopEffects);
}
