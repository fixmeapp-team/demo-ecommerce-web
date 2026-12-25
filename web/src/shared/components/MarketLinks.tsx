import { useLocation } from "react-router";
import { listOpenMarkets } from "@/shared/market/current-market";
import { makeMarketAddress } from "@/shared/market/market-address";

/** Tells search engines where this page is for other languages and countries. React puts it into the head. */
export function MarketLinks() {
  const { pathname: pagePath } = useLocation();
  const { origin: siteAddress } = window.location;
  return (
    <>
      {listOpenMarkets().map((market) => (
        <link
          key={market.code}
          href={siteAddress + makeMarketAddress(market, pagePath)}
          hrefLang={market.locale}
          rel="alternate"
        />
      ))}
      {/* Without a market, everybody gets their own. */}
      <link href={siteAddress + pagePath} hrefLang="x-default" rel="alternate" />
    </>
  );
}
