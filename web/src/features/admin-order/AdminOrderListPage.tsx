import { Link, useSearchParams } from "react-router";
import { SearchDaysForm } from "@/features/admin/SearchDaysForm";
import { useMarketList } from "@/features/admin-market/market-list";
import { OrderFilterFields } from "@/features/order/OrderFilterFields";
import { OrderStatusBadge } from "@/features/order/OrderStatusBadge";
import type { Market, Order } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { DataTable } from "@/shared/components/DataTable";
import { SelectField } from "@/shared/components/FormField";
import { MoneyText } from "@/shared/components/MoneyText";
import { PageHeading } from "@/shared/components/PageHeading";
import { EmptyState, LoadingState, LoadMoreButton, ProblemState } from "@/shared/components/PageState";
import { formatDateTime, formatNumber, formatPersonName } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { useAdminOrderList } from "./admin-order-api";
import {
  listOrderSorts,
  readAdminOrderFilter,
  writeAdminOrderFilter,
  type AdminOrderFilter,
} from "./admin-order-filter";

/** The filter and the column need the markets, so they are loaded first. */
export function AdminOrderListPage() {
  const { texts } = useLanguage();
  const { data: marketItems, error: marketError, refetch: reloadMarkets } = useMarketList();
  return (
    <>
      <PageHeading title={texts.adminOrder.listTitle} />
      {marketItems !== undefined ? (
        <OrderList marketItems={marketItems} />
      ) : marketError ? (
        <ProblemState problem={marketError} onRetry={() => void reloadMarkets()} />
      ) : (
        <LoadingState />
      )}
    </>
  );
}

type OrderListProps = { marketItems: Market[] };

function OrderList({ marketItems }: OrderListProps) {
  const { texts, languageCode } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const orderFilter = readAdminOrderFilter(searchParams, marketItems);
  const { marketCode, searchText, firstDay, lastDay, customerId } = orderFilter;
  const orderList = useAdminOrderList(orderFilter);

  const changeFilter = (changedPart: Partial<AdminOrderFilter>) =>
    setSearchParams(writeAdminOrderFilter({ ...orderFilter, ...changedPart }), { preventScrollReset: true });

  const renderOrders = () => {
    if (orderList.items === undefined) {
      return orderList.listError ? (
        <ProblemState problem={orderList.listError} onRetry={orderList.reloadList} />
      ) : (
        <LoadingState />
      );
    }
    if (orderList.items.length === 0) {
      return (
        <EmptyState title={texts.order.noMatches}>
          {writeAdminOrderFilter(orderFilter).size > 0 && (
            <ActionButton look="secondary" onClick={() => setSearchParams({})}>
              {texts.catalog.clearFilters}
            </ActionButton>
          )}
        </EmptyState>
      );
    }
    return (
      <>
        {orderList.totalCount !== undefined && (
          <p className="mb-2 text-ink-soft">
            {texts.adminOrder.orderCount(
              orderList.totalCount,
              formatNumber(orderList.totalCount, languageCode),
            )}
          </p>
        )}
        <DataTable
          caption={texts.adminOrder.listTitle}
          columnTitles={[
            texts.adminOrder.code,
            texts.adminOrder.date,
            texts.adminOrder.customer,
            texts.adminCatalog.market,
            texts.cart.total,
            texts.order.statusLabel,
          ]}
        >
          {orderList.items.map((shownOrder) => (
            <OrderRow
              key={shownOrder.id}
              marketName={marketItems.find((market) => market.code === shownOrder.market_code)?.name}
              shownOrder={shownOrder}
            />
          ))}
        </DataTable>
        <LoadMoreButton {...orderList} onLoadMore={() => void orderList.loadMore()} />
      </>
    );
  };

  return (
    <>
      <SearchDaysForm
        searchLabel={texts.adminOrder.searchLabel}
        key={[searchText, firstDay, lastDay].join("|")}
        firstDay={firstDay}
        lastDay={lastDay}
        searchText={searchText}
        onSearch={changeFilter}
      />
      <OrderFilterFields
        offeredSorts={listOrderSorts(marketCode)}
        orderFilter={orderFilter}
        onFilterChange={changeFilter}
      >
        <SelectField
          className="w-44"
          label={texts.adminCatalog.market}
          value={marketCode ?? ""}
          onChange={({ target: { value: chosenCode } }) =>
            changeFilter({ marketCode: chosenCode === "" ? undefined : chosenCode })
          }
        >
          <option value="">{texts.adminCatalog.allMarkets}</option>
          {marketItems.map((market) => (
            <option key={market.code} value={market.code}>
              {market.name}
            </option>
          ))}
        </SelectField>
      </OrderFilterFields>
      {customerId !== "" && (
        <p className="mb-4 flex flex-wrap items-center gap-x-4">
          {texts.adminOrder.oneCustomer}
          <ActionButton look="plain" onClick={() => changeFilter({ customerId: "" })}>
            {texts.adminOrder.allCustomers}
          </ActionButton>
        </p>
      )}
      {renderOrders()}
    </>
  );
}

type OrderRowProps = { shownOrder: Order; marketName: string | undefined };

function OrderRow({ shownOrder, marketName }: OrderRowProps) {
  const { languageCode } = useLanguage();
  const { customer: orderCustomer } = shownOrder;
  return (
    <tr>
      <td className="whitespace-nowrap">
        <Link className="font-semibold text-brand hover:underline" to={`/orders/${shownOrder.id}`}>
          {shownOrder.code}
        </Link>
      </td>
      <td className="whitespace-nowrap">{formatDateTime(shownOrder.created_at, languageCode)}</td>
      <td className="wrap-anywhere">
        {orderCustomer && (
          <>
            {formatPersonName(orderCustomer, languageCode)}
            <span className="block text-sm text-ink-soft">{orderCustomer.email}</span>
          </>
        )}
      </td>
      <td>{marketName ?? shownOrder.market_code}</td>
      <td className="text-right whitespace-nowrap">
        <MoneyText currencyCode={shownOrder.currency} exactAmount={shownOrder.total} />
      </td>
      <td>
        <OrderStatusBadge orderStatus={shownOrder.status} />
      </td>
    </tr>
  );
}
