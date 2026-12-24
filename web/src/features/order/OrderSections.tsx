import type { ReactNode } from "react";
import type { Order } from "@/shared/api/contract-models";
import { useLanguage } from "@/shared/language/use-language";
import { makeOrderLine } from "./order-line";
import { OrderLines } from "./OrderLines";
import { OrderTimeline } from "./OrderTimeline";
import { ShippingAddressBlock } from "./ShippingAddressBlock";

type OrderSectionsProps = {
  shownOrder: Order;
  /** More about the order, above the address. */
  children?: ReactNode;
};

/** The body of an order page: products, timeline and address. The names and prices are those of the order. */
export function OrderSections({ shownOrder, children }: OrderSectionsProps) {
  const { texts, translate } = useLanguage();
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
      <section className="rounded-panel border border-line bg-surface p-4 sm:p-6">
        <h2 className="mb-2 text-xl font-semibold">{texts.checkout.summaryTitle}</h2>
        <OrderLines
          orderLines={(shownOrder.items ?? []).map((orderItem) => makeOrderLine(orderItem, translate))}
          totalPrice={shownOrder.total}
        />
      </section>
      <div className="flex flex-col gap-6">
        <OrderTimeline shownOrder={shownOrder} />
        {children}
        <ShippingAddressBlock orderNote={shownOrder.note} shippingAddress={shownOrder.shipping_address} />
      </div>
    </div>
  );
}
