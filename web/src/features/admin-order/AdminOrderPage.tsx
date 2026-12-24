import { Link, useParams } from "react-router";
import { ChangesLink } from "@/features/admin-change/ChangesLink";
import { OrderActionButton } from "@/features/order/OrderActionButton";
import { OrderLoader } from "@/features/order/OrderLoader";
import { OrderSections } from "@/features/order/OrderSections";
import { OrderStatusBadge } from "@/features/order/OrderStatusBadge";
import type { Order } from "@/shared/api/contract-models";
import { PageHeading } from "@/shared/components/PageHeading";
import { formatPhoneNumber } from "@/shared/form/phone-number";
import { formatDateTime, formatPersonName } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { useAdminOrder, useAdminOrderActions } from "./admin-order-api";

export function AdminOrderPage() {
  const { orderId = "" } = useParams();
  const orderQuery = useAdminOrder(orderId);
  return (
    <OrderLoader
      orderQuery={orderQuery}
      renderOrder={(shownOrder) => <AdminOrderDetails shownOrder={shownOrder} />}
    />
  );
}

type AdminOrderDetailsProps = { shownOrder: Order };

function AdminOrderDetails({ shownOrder }: AdminOrderDetailsProps) {
  const { texts, languageCode } = useLanguage();
  const { status: orderStatus, customer: orderCustomer } = shownOrder;
  const { shipOrder, deliverOrder, cancelOrder } = useAdminOrderActions(shownOrder.id);
  const canCancel = ["pending_payment", "paid", "shipped"].includes(orderStatus);
  return (
    <>
      <PageHeading title={texts.order.title(shownOrder.code)}>
        <ChangesLink targetId={shownOrder.id} />
        <OrderStatusBadge orderStatus={orderStatus} />
      </PageHeading>
      <p className="mb-4 text-ink-soft">
        {texts.order.placedAt(formatDateTime(shownOrder.created_at, languageCode))}
      </p>
      <div className="mb-6 flex flex-wrap gap-3 empty:hidden">
        {orderStatus === "paid" && (
          <OrderActionButton
            doneText={texts.adminOrder.shipDone}
            explanation={texts.adminOrder.shipText}
            label={texts.adminOrder.shipLabel}
            orderAction={shipOrder}
            question={texts.adminOrder.shipQuestion}
          />
        )}
        {orderStatus === "shipped" && (
          <OrderActionButton
            doneText={texts.adminOrder.deliverDone}
            explanation={texts.adminOrder.deliverText}
            label={texts.adminOrder.deliverLabel}
            orderAction={deliverOrder}
            question={texts.adminOrder.deliverQuestion}
          />
        )}
        {canCancel && (
          <OrderActionButton
            doneText={texts.order.cancelDone}
            explanation={
              orderStatus === "shipped" ? texts.adminOrder.cancelShippedText : texts.adminOrder.cancelText
            }
            isDangerous
            label={texts.order.cancelLabel}
            orderAction={cancelOrder}
            question={texts.order.cancelQuestion}
          />
        )}
      </div>
      <OrderSections shownOrder={shownOrder}>
        {orderCustomer && (
          <section className="rounded-panel border border-line bg-surface p-4 wrap-anywhere sm:p-6">
            <h2 className="mb-2 text-xl font-semibold">{texts.adminOrder.customer}</h2>
            <p>
              <Link className="text-brand underline underline-offset-4" to={`/users/${orderCustomer.id}`}>
                {formatPersonName(orderCustomer, languageCode)}
              </Link>
            </p>
            <p>{orderCustomer.email}</p>
            <p>
              {orderCustomer.phone === null
                ? texts.adminOrder.noPhone
                : formatPhoneNumber(orderCustomer.phone)}
            </p>
            <Link
              className="mt-2 inline-block text-brand underline underline-offset-4"
              to={`/orders?customer=${orderCustomer.id}`}
            >
              {texts.adminOrder.customerOrders}
            </Link>
          </section>
        )}
      </OrderSections>
    </>
  );
}
