import { Link, useSearchParams } from "react-router";
import type { Order } from "@/shared/api/contract-models";
import { ActionButton, ButtonLink } from "@/shared/components/ActionButton";
import { MoneyText } from "@/shared/components/MoneyText";
import { PageHeading } from "@/shared/components/PageHeading";
import { EmptyState, LoadingState, LoadMoreButton, ProblemState } from "@/shared/components/PageState";
import { formatDateTime } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { useMyOrderList } from "./order-api";
import { readOrderFilter, writeOrderFilter, type OrderFilter } from "./order-filter";
import { OrderFilterFields } from "./OrderFilterFields";
import { OrderStatusBadge } from "./OrderStatusBadge";

export function OrderListPage() {
  const { texts } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const orderFilter = readOrderFilter(searchParams);
  const orderList = useMyOrderList(orderFilter);
  const isFiltered = orderFilter.orderStatuses.length > 0;

  const changeFilter = (changedPart: Partial<OrderFilter>) =>
    setSearchParams(writeOrderFilter({ ...orderFilter, ...changedPart }), { preventScrollReset: true });

  const renderOrders = () => {
    if (orderList.items === undefined) {
      return orderList.listError ? (
        <ProblemState problem={orderList.listError} onRetry={orderList.reloadList} />
      ) : (
        <LoadingState />
      );
    }
    if (orderList.items.length === 0) {
      return isFiltered ? (
        <EmptyState title={texts.order.noMatches}>
          <ActionButton look="secondary" onClick={() => changeFilter({ orderStatuses: [] })}>
            {texts.catalog.clearFilters}
          </ActionButton>
        </EmptyState>
      ) : (
        <EmptyState title={texts.order.noOrders}>
          <ButtonLink to="/products">{texts.cart.startShopping}</ButtonLink>
        </EmptyState>
      );
    }
    return (
      <>
        <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
          {orderList.items.map((shownOrder) => (
            <OrderListItem key={shownOrder.id} shownOrder={shownOrder} />
          ))}
        </ul>
        <LoadMoreButton {...orderList} onLoadMore={() => void orderList.loadMore()} />
      </>
    );
  };

  return (
    <>
      <PageHeading title={texts.order.listTitle} />
      <OrderFilterFields orderFilter={orderFilter} onFilterChange={changeFilter} />
      {renderOrders()}
    </>
  );
}

type OrderListItemProps = { shownOrder: Order };

function OrderListItem({ shownOrder }: OrderListItemProps) {
  const { languageCode } = useLanguage();
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4">
      <div className="min-w-48 flex-1">
        <Link className="font-semibold text-brand hover:underline" to={`/orders/${shownOrder.id}`}>
          {shownOrder.code}
        </Link>
        <p className="text-sm text-ink-soft">{formatDateTime(shownOrder.created_at, languageCode)}</p>
      </div>
      <OrderStatusBadge orderStatus={shownOrder.status} />
      <MoneyText
        className="ml-auto min-w-28 text-right font-bold"
        currencyCode={shownOrder.currency}
        exactAmount={shownOrder.total}
      />
    </li>
  );
}
