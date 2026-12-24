import type { LocalizedText, OrderItem } from "@/shared/api/contract-models";

export type OrderLine = {
  lineId: string;
  productName: LocalizedText | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

/** Without a link to the product: it may have been changed or deleted since. */
export function makeOrderLine(orderItem: OrderItem): OrderLine {
  return {
    lineId: orderItem.id,
    productName: orderItem.name,
    quantity: orderItem.quantity,
    unitPrice: orderItem.unit_price,
    lineTotal: orderItem.line_total,
  };
}
