import type { ReactNode } from "react";
import { CheckboxField, SelectField } from "@/shared/components/FormField";
import type { InterfaceTexts } from "@/shared/language/text-en";
import { useLanguage } from "@/shared/language/use-language";
import { ORDER_SORTS, ORDER_STATUSES, type OrderFilter, type OrderSort } from "./order-filter";
import { getStatusLabel } from "./OrderStatusBadge";

type OrderFilterFieldsProps = {
  orderFilter: OrderFilter;
  offeredSorts?: readonly OrderSort[];
  /** More fields, before the sorting. */
  children?: ReactNode;
  onFilterChange: (changedPart: Partial<OrderFilter>) => void;
};

function getSortLabel(sortOrder: OrderSort, texts: InterfaceTexts): string {
  const sortLabelMap: Record<OrderSort, string> = {
    "-created_at": texts.order.sortNewest,
    created_at: texts.order.sortOldest,
    "-total": texts.order.sortDearest,
    total: texts.order.sortCheapest,
  };
  return sortLabelMap[sortOrder];
}

/** Status and sorting. Both work at once, without a button. */
export function OrderFilterFields({
  orderFilter,
  offeredSorts = ORDER_SORTS,
  children,
  onFilterChange,
}: OrderFilterFieldsProps) {
  const { texts } = useLanguage();
  const { orderStatuses, sortOrder } = orderFilter;
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <fieldset>
        <legend className="mb-2 font-medium">{texts.order.statusLabel}</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {ORDER_STATUSES.map((orderStatus) => (
            <CheckboxField
              key={orderStatus}
              checked={orderStatuses.includes(orderStatus)}
              label={getStatusLabel(orderStatus, texts)}
              onChange={(changeEvent) =>
                onFilterChange({
                  orderStatuses: changeEvent.target.checked
                    ? [...orderStatuses, orderStatus]
                    : orderStatuses.filter((chosenStatus) => chosenStatus !== orderStatus),
                })
              }
            />
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-4">
        {children}
        <SelectField
          className="w-48"
          label={texts.catalog.sortLabel}
          value={sortOrder}
          onChange={(changeEvent) => onFilterChange({ sortOrder: changeEvent.target.value as OrderSort })}
        >
          {offeredSorts.map((offeredSort) => (
            <option key={offeredSort} value={offeredSort}>
              {getSortLabel(offeredSort, texts)}
            </option>
          ))}
        </SelectField>
      </div>
    </div>
  );
}
