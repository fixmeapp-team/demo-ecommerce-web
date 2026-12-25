import { PageHeading } from "@/shared/components/PageHeading";
import { LoadingState, ProblemState } from "@/shared/components/PageState";
import { useChangedParts } from "@/shared/form/changed-parts";
import { LeaveGuard } from "@/shared/form/LeaveGuard";
import { useLanguage } from "@/shared/language/use-language";
import { useMarketList } from "./market-list";
import { MarketPart } from "./MarketPart";

/** Where the shop sells: one part for each market. */
export function MarketListPage() {
  const { texts } = useLanguage();
  const { data: marketItems, error: marketError, refetch: reloadMarkets } = useMarketList();
  const { changedParts, watchPart } = useChangedParts();
  return (
    <>
      <PageHeading title={texts.adminMarket.listTitle} />
      {marketItems !== undefined ? (
        <div className="flex flex-col gap-4">
          <p className="max-w-4xl text-ink-soft">{texts.adminMarket.pageHint}</p>
          {marketItems.map((market) => (
            <MarketPart key={market.code} market={market} onPartChange={watchPart} />
          ))}
        </div>
      ) : marketError ? (
        <ProblemState problem={marketError} onRetry={() => void reloadMarkets()} />
      ) : (
        <LoadingState />
      )}
      <LeaveGuard changedParts={changedParts} hasChanges={changedParts.length > 0} />
    </>
  );
}
