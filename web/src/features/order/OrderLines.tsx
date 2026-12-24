import { MoneyText } from "@/shared/components/MoneyText";
import { useLanguage } from "@/shared/language/use-language";
import type { OrderLine } from "./order-line";

type OrderLinesProps = { orderLines: OrderLine[]; totalPrice: number };

/** What is bought, and the total. */
export function OrderLines({ orderLines, totalPrice }: OrderLinesProps) {
  const { texts, translate } = useLanguage();
  return (
    <div>
      <ul className="divide-y divide-line">
        {orderLines.map(({ lineId, productName, quantity, unitPrice, lineTotal }) => (
          <li key={lineId} className="flex justify-between gap-4 py-2">
            <span className="min-w-0 wrap-anywhere">
              {productName === null ? texts.cart.unknownProduct : translate(productName)}
              <span className="block text-sm text-ink-soft">
                {quantity} × <MoneyText dongAmount={unitPrice} />
              </span>
            </span>
            <MoneyText className="whitespace-nowrap" dongAmount={lineTotal} />
          </li>
        ))}
      </ul>
      <p className="mt-2 flex items-baseline justify-between gap-4 border-t border-line-strong pt-3 font-bold">
        {texts.cart.total}
        <MoneyText className="text-xl text-brand" dongAmount={totalPrice} />
      </p>
    </div>
  );
}
