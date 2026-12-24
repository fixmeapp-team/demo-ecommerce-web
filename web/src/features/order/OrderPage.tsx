import { useParams } from "react-router";
import type { Order } from "@/shared/api/contract-models";
import { ButtonLink } from "@/shared/components/ActionButton";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { formatDateTime } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { useCancelOrder, useMyOrder } from "./order-api";
import { OrderActionButton } from "./OrderActionButton";
import { OrderLoader } from "./OrderLoader";
import { OrderSections } from "./OrderSections";
import { OrderStatusBadge } from "./OrderStatusBadge";

export function OrderPage() {
  const { orderId = "" } = useParams();
  const orderQuery = useMyOrder(orderId);
  return (
    <OrderLoader
      orderQuery={orderQuery}
      renderOrder={(shownOrder) => <OrderDetails shownOrder={shownOrder} />}
    />
  );
}

type OrderDetailsProps = { shownOrder: Order };

function OrderDetails({ shownOrder }: OrderDetailsProps) {
  const { texts, languageCode } = useLanguage();
  const cancelOrder = useCancelOrder(shownOrder.id);
  const isUnpaid = shownOrder.status === "pending_payment";
  const isPaid = shownOrder.status === "paid";
  const isCanceled = shownOrder.status === "canceled";
  return (
    <>
      <PageHeading title={texts.order.title(shownOrder.code)}>
        <OrderStatusBadge orderStatus={shownOrder.status} />
      </PageHeading>
      <p className="mb-4 text-ink-soft">
        {texts.order.placedAt(formatDateTime(shownOrder.created_at, languageCode))}
      </p>
      {(isUnpaid || isPaid) && (
        <div className="mb-6 flex flex-wrap items-center gap-3">
          {isUnpaid && <ButtonLink to={`/orders/${shownOrder.id}/pay`}>{texts.payment.payNow}</ButtonLink>}
          <OrderActionButton
            doneText={texts.order.cancelDone}
            explanation={isPaid ? texts.order.cancelPaidText : texts.order.cancelUnpaidText}
            isDangerous
            label={texts.order.cancelLabel}
            orderAction={cancelOrder}
            question={texts.order.cancelQuestion}
          />
        </div>
      )}
      {isCanceled && (
        <NoticeMessage className="mb-6" tone="warning">
          {shownOrder.paid_at === null ? texts.order.canceledUnpaid : texts.order.canceledPaid}
        </NoticeMessage>
      )}
      <OrderSections shownOrder={shownOrder} />
    </>
  );
}
