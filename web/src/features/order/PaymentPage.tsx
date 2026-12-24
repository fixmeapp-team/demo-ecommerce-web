import { useState } from "react";
import { Navigate } from "react-router";
import { describeProblem } from "@/shared/api/api-problem";
import type { Order } from "@/shared/api/contract-models";
import { ActionButton, ButtonLink } from "@/shared/components/ActionButton";
import { CheckboxField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { useLanguage } from "@/shared/language/use-language";
import { usePayOrder } from "./order-api";
import { OrderLines } from "./OrderLines";
import { OrderLoader } from "./OrderLoader";
import { PaymentDeadline } from "./PaymentDeadline";

/** Never a real card form: this shop takes no money. */
export function PaymentPage() {
  return <OrderLoader renderOrder={(shownOrder) => <PaymentForm shownOrder={shownOrder} />} />;
}

type PaymentFormProps = { shownOrder: Order };

function PaymentForm({ shownOrder }: PaymentFormProps) {
  const { texts } = useLanguage();
  const payOrder = usePayOrder(shownOrder.id);
  const [isDeclined, setIsDeclined] = useState(false);
  const orderPath = `/orders/${shownOrder.id}`;

  // Paid just now or in another tab, or canceled: the order page tells which.
  if (shownOrder.status !== "pending_payment") return <Navigate replace to={orderPath} />;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <PageHeading title={texts.payment.title(shownOrder.code)} />
      <NoticeMessage>{texts.payment.demoNotice}</NoticeMessage>
      <PaymentDeadline createdAt={shownOrder.created_at} />
      <section className="rounded-panel border border-line bg-surface p-4 sm:p-6">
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
      <CheckboxField
        checked={isDeclined}
        hint={texts.payment.declineHint}
        label={texts.payment.declineLabel}
        onChange={(changeEvent) => setIsDeclined(changeEvent.target.checked)}
      />
      {payOrder.error && (
        <NoticeMessage tone="danger">{describeProblem(payOrder.error, texts)}</NoticeMessage>
      )}
      <div className="flex flex-wrap gap-3">
        <ActionButton isBusy={payOrder.isPending} onClick={() => payOrder.mutate({ isDeclined })}>
          {texts.payment.payNow}
        </ActionButton>
        <ButtonLink look="secondary" to={orderPath}>
          {texts.payment.payLater}
        </ButtonLink>
      </div>
    </div>
  );
}
