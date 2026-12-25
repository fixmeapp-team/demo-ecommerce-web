import { useEffect } from "react";
import { useLanguage } from "@/shared/language/use-language";
import type { ClosedMarketError } from "@/shared/market/closed-market";
import { makeMarketAddress } from "@/shared/market/market-address";

type ClosedMarketPageProps = { closedMarket: ClosedMarketError };

/** Says why there is no shop here, and leads to the same page in the others. Nobody is sent there silently: prices differ. */
export function ClosedMarketPage({ closedMarket }: ClosedMarketPageProps) {
  const { texts, languageCode } = useLanguage();
  const { openMarkets, pagePath } = closedMarket;
  useEffect(() => {
    document.documentElement.lang = languageCode;
    document.title = texts.page.closedTitle;
  }, [languageCode, texts]);
  return (
    <main className="mx-auto flex max-w-2xl flex-col items-start gap-4 p-8">
      <h1 className="text-2xl font-bold">{texts.page.closedTitle}</h1>
      <p>{texts.page.closedText}</p>
      <ul className="flex flex-col gap-2">
        {openMarkets.map((market) => (
          <li key={market.code}>
            <a
              className="inline-flex min-h-11 items-center text-brand underline underline-offset-4"
              href={makeMarketAddress(market, pagePath)}
            >
              {texts.page.openShop(market.name)}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
