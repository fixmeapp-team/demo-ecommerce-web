import type { CartLine } from "@/features/cart/use-cart";
import { ApiProblem } from "@/shared/api/api-problem";
import type { PlaceOrderRequest } from "@/shared/api/contract-models";
import { createMarketText } from "@/shared/market/market-text";

/** An order that was sent and whose answer is not known yet. */
export type OrderAttempt = {
  /** `Idempotency-Key`: with the same one, the API gives the first order instead of a second one. */
  attemptKey: string;
  userId: string;
  orderBody: PlaceOrderRequest;
  /** What was in the cart, because the API compares only the body. */
  cartText: string;
};

/** Every market has its own, so that an order started in one is never sent in another. */
const getStoredAttempt = createMarketText("order-attempt", { isPerTab: true });

export function readOrderAttempt(userId: string): OrderAttempt | undefined {
  try {
    const orderAttempt = JSON.parse(getStoredAttempt().readText() ?? "null") as OrderAttempt | null;
    return orderAttempt?.userId === userId ? orderAttempt : undefined;
  } catch {
    return undefined;
  }
}

export function forgetOrderAttempt() {
  getStoredAttempt().writeText(null);
}

function makeAttemptKey(): string {
  // Not randomUUID, which browsers have only on https and localhost.
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (randomByte) =>
    randomByte.toString(16).padStart(2, "0"),
  ).join("");
}

export function describeCartLines(cartLines: CartLine[]): string {
  return cartLines
    .map(({ productId, quantity, unitPrice }) => `${productId}:${quantity}:${unitPrice}`)
    .toSorted()
    .join(",");
}

/** The attempt to send: the last one when nothing has changed since, otherwise a new one. Saved before it is sent. */
export function prepareOrderAttempt(newAttempt: Omit<OrderAttempt, "attemptKey">): OrderAttempt {
  const lastAttempt = readOrderAttempt(newAttempt.userId);
  const isSameOrder =
    lastAttempt !== undefined &&
    lastAttempt.cartText === newAttempt.cartText &&
    JSON.stringify(lastAttempt.orderBody) === JSON.stringify(newAttempt.orderBody);
  if (isSameOrder) return lastAttempt;
  const orderAttempt = { ...newAttempt, attemptKey: makeAttemptKey() };
  getStoredAttempt().writeText(JSON.stringify(orderAttempt));
  return orderAttempt;
}

/** Without an answer, or after a server failure, nobody knows whether the order was placed. */
export function isOutcomeUnknown(thrownError: unknown): boolean {
  return !(thrownError instanceof ApiProblem) || thrownError.isTemporary() || thrownError.statusCode < 400;
}
