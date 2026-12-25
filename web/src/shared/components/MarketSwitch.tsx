import { useLocation } from "react-router";
import type { Market } from "@/shared/api/contract-models";
import { getCurrencySymbol } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { chosenMarket, getCurrentMarket, listOpenMarkets } from "@/shared/market/current-market";
import { dropPrices, makeMarketAddress } from "@/shared/market/market-address";
import { openAddress } from "@/shared/market/open-address";

/** `Tiếng Việt`, in the market's own language. */
function describeLanguage({ locale }: Market): string {
  const [languagePart = locale] = locale.split("-");
  const languageName = new Intl.DisplayNames([locale], { type: "language" }).of(languagePart) ?? languagePart;
  return languageName.charAt(0).toLocaleUpperCase(locale) + languageName.slice(1);
}

/** Opens the same page in another market. The search is kept, but not the prices. */
export function MarketSwitch() {
  const { texts } = useLanguage();
  const { pathname: pagePath, search: pageQuery } = useLocation();
  const currentMarket = getCurrentMarket();
  const openMarkets = listOpenMarkets();

  const openMarket = (marketCode: string) => {
    const newMarket = openMarkets.find((market) => market.code === marketCode);
    if (newMarket === undefined) return;
    chosenMarket.writeText(newMarket.code);
    openAddress(makeMarketAddress(newMarket, pagePath, dropPrices(pageQuery)));
  };

  return (
    // The list is as wide as its longest name, so on the closed one lies a short text. Without
    // `overflow-hidden`, Safari counts the hidden width too, and the whole page scrolls sideways.
    <span className="relative inline-grid min-h-11 overflow-hidden place-items-center rounded-control border border-line-strong bg-surface px-3 whitespace-nowrap has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
      <span aria-hidden>
        {currentMarket.locale.split("-")[0]?.toUpperCase()} · {getCurrencySymbol(currentMarket.currency)}
      </span>
      <select
        aria-label={texts.common.market}
        className="absolute inset-0 cursor-pointer opacity-0"
        value={currentMarket.code}
        onChange={(changeEvent) => openMarket(changeEvent.target.value)}
      >
        {openMarkets.map((market) => (
          <option key={market.code} lang={market.locale} value={market.code}>
            {[market.name, describeLanguage(market), getCurrencySymbol(market.currency)].join(" · ")}
          </option>
        ))}
      </select>
    </span>
  );
}
