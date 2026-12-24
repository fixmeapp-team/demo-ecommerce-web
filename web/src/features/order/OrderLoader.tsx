import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { hasProblemCode } from "@/shared/api/api-problem";
import type { Order } from "@/shared/api/contract-models";
import { NotFoundMessage } from "@/shared/components/NotFoundMessage";
import { LoadingState, ProblemState } from "@/shared/components/PageState";

type OrderLoaderProps = {
  orderQuery: UseQueryResult<Order>;
  renderOrder: (shownOrder: Order) => ReactNode;
};

/** One order, or why it cannot be shown. */
export function OrderLoader({ orderQuery, renderOrder }: OrderLoaderProps) {
  const { data: shownOrder, error: orderError, refetch: reloadOrder } = orderQuery;
  if (hasProblemCode(orderError, "not_found")) return <NotFoundMessage />;
  if (shownOrder !== undefined) return renderOrder(shownOrder);
  return orderError ? (
    <ProblemState problem={orderError} onRetry={() => void reloadOrder()} />
  ) : (
    <LoadingState />
  );
}
