import type { Order } from "@/shared/api/contract-models";
import { joinClasses } from "@/shared/components/join-classes";
import { formatDateTime } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { ORDER_STATUSES } from "./order-filter";

type OrderTimelineProps = { shownOrder: Order };

/** What has happened with the order and when, and what is still to come. */
export function OrderTimeline({ shownOrder }: OrderTimelineProps) {
  const { texts, languageCode } = useLanguage();
  const isKnownStatus = ORDER_STATUSES.some((orderStatus) => orderStatus === shownOrder.status);
  const isFinished = shownOrder.status === "canceled" || !isKnownStatus;
  const timelineSteps = [
    { stepLabel: texts.order.stepPlaced, stepTime: shownOrder.created_at },
    { stepLabel: texts.order.statusPaid, stepTime: shownOrder.paid_at },
    { stepLabel: texts.order.stepShipped, stepTime: shownOrder.shipped_at },
    { stepLabel: texts.order.statusDelivered, stepTime: shownOrder.delivered_at },
    { stepLabel: texts.order.statusCanceled, stepTime: shownOrder.canceled_at, isException: true },
    // Steps that will not come any more are left out.
  ].filter(({ stepTime, isException }) => stepTime !== null || !(isFinished || isException));

  return (
    <section className="rounded-panel border border-line bg-surface p-4 sm:p-6">
      <h2 className="mb-3 text-xl font-semibold">{texts.order.timelineTitle}</h2>
      <ol>
        {timelineSteps.map(({ stepLabel, stepTime }) => (
          <li
            key={stepLabel}
            className="relative border-l-2 border-line pb-4 pl-5 last:border-transparent last:pb-0"
          >
            <span
              aria-hidden
              className={joinClasses(
                "absolute top-1 -left-[0.4375rem] size-3 rounded-full border-2",
                stepTime === null ? "border-line-strong bg-surface" : "border-brand bg-brand",
              )}
            />
            <p className={stepTime === null ? "text-ink-soft" : "font-medium"}>{stepLabel}</p>
            <p className="text-sm text-ink-soft">
              {stepTime === null ? texts.order.stepOpen : formatDateTime(stepTime, languageCode)}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
