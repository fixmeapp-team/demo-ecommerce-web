import { StatusBadge, type BadgeTone } from "@/shared/components/StatusBadge";
import type { InterfaceTexts } from "@/shared/language/text-en";
import { useLanguage } from "@/shared/language/use-language";

const STATUS_TONE_MAP: Partial<Record<string, BadgeTone>> = {
  pending_payment: "warning",
  paid: "brand",
  shipped: "brand",
  delivered: "neutral",
  canceled: "danger",
};

/** The API may add statuses within v1: a new one is shown as it is. */
export function getStatusLabel(orderStatus: string, texts: InterfaceTexts): string {
  const statusLabelMap: Partial<Record<string, string>> = {
    pending_payment: texts.order.statusPendingPayment,
    paid: texts.order.statusPaid,
    shipped: texts.order.statusShipped,
    delivered: texts.order.statusDelivered,
    canceled: texts.order.statusCanceled,
  };
  return statusLabelMap[orderStatus] ?? orderStatus;
}

type OrderStatusBadgeProps = { orderStatus: string };

export function OrderStatusBadge({ orderStatus }: OrderStatusBadgeProps) {
  const { texts } = useLanguage();
  return (
    <StatusBadge tone={STATUS_TONE_MAP[orderStatus] ?? "neutral"}>
      {getStatusLabel(orderStatus, texts)}
    </StatusBadge>
  );
}
