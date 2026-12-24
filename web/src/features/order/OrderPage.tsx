import type { Order } from "@/shared/api/contract-models";
import { ButtonLink } from "@/shared/components/ActionButton";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { formatDateTime } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { OrderLines } from "./OrderLines";
import { OrderLoader } from "./OrderLoader";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { ShippingAddressBlock } from "./ShippingAddressBlock";

export function OrderPage() {
  return <OrderLoader renderOrder={(shownOrder) => <OrderDetails shownOrder={shownOrder} />} />;
}

type OrderDetailsProps = { shownOrder: Order };

function OrderDetails({ shownOrder }: OrderDetailsProps) {
  const { texts, languageCode } = useLanguage();
  return (
    <>
      <PageHeading title={texts.order.title(shownOrder.code)}>
        <OrderStatusBadge orderStatus={shownOrder.status} />
      </PageHeading>
      <p className="mb-4 text-ink-soft">
        {texts.order.placedAt(formatDateTime(shownOrder.created_at, languageCode))}
      </p>
      {shownOrder.status === "pending_payment" && (
        <div className="mb-6 flex flex-wrap items-center gap-4">
          <ButtonLink to={`/orders/${shownOrder.id}/pay`}>{texts.payment.payNow}</ButtonLink>
        </div>
      )}
      {shownOrder.status === "canceled" && shownOrder.paid_at === null && (
        <NoticeMessage className="mb-6" tone="warning">
          {texts.order.canceledUnpaid}
        </NoticeMessage>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="rounded-panel border border-line bg-surface p-4 sm:p-6">
          <h2 className="mb-2 text-xl font-semibold">{texts.checkout.summaryTitle}</h2>
          <OrderLines
            orderLines={(shownOrder.items ?? []).map((orderItem) => ({
              lineId: orderItem.id,
              productName: orderItem.name,
              quantity: orderItem.quantity,
              lineTotal: orderItem.line_total,
            }))}
            totalPrice={shownOrder.total}
          />
        </section>
        <ShippingAddressBlock orderNote={shownOrder.note} shippingAddress={shownOrder.shipping_address} />
      </div>
    </>
  );
}
