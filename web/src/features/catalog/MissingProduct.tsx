import { ButtonLink } from "@/shared/components/ActionButton";
import { NotFoundMessage } from "@/shared/components/NotFoundMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { LoadingState } from "@/shared/components/PageState";
import { useLanguage } from "@/shared/language/use-language";
import { getCurrentMarket } from "@/shared/market/current-market";
import { makeMarketAddress } from "@/shared/market/market-address";
import { useOfferingMarkets } from "./catalog-api";

type MissingProductProps = { productId: string };

/** After a switch or a shared link, the product may exist, but only in another market. */
export function MissingProduct({ productId }: MissingProductProps) {
  const { texts } = useLanguage();
  const { offeringMarkets, isLoading } = useOfferingMarkets(productId);
  if (isLoading) return <LoadingState />;
  if (offeringMarkets.length === 0) return <NotFoundMessage />;
  return (
    <>
      <PageHeading title={texts.catalog.notOfferedTitle} />
      <p className="mb-4">{texts.catalog.notOfferedText(getCurrentMarket().name)}</p>
      <div className="flex flex-wrap items-center gap-4">
        <ButtonLink to="/products">{texts.catalog.allProducts}</ButtonLink>
        {offeringMarkets.map((market) => (
          <a
            key={market.code}
            className="text-brand underline underline-offset-4"
            href={makeMarketAddress(market, `/products/${productId}`)}
          >
            {texts.catalog.offeredIn(market.name)}
          </a>
        ))}
      </div>
    </>
  );
}
