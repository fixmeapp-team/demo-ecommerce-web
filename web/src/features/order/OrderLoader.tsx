import type { ReactNode } from "react";
import { useParams } from "react-router";
import { hasProblemCode } from "@/shared/api/api-problem";
import type { Order } from "@/shared/api/contract-models";
import { NotFoundMessage } from "@/shared/components/NotFoundMessage";
import { LoadingState, ProblemState } from "@/shared/components/PageState";
import { useMyOrder } from "./order-api";

type OrderLoaderProps = { renderOrder: (shownOrder: Order) => ReactNode };

/** Loads the order of the address, `:orderId`. */
export function OrderLoader({ renderOrder }: OrderLoaderProps) {
  const { orderId = "" } = useParams();
  const { data: shownOrder, error: orderError, refetch: reloadOrder } = useMyOrder(orderId);
  if (hasProblemCode(orderError, "not_found")) return <NotFoundMessage />;
  if (shownOrder !== undefined) return renderOrder(shownOrder);
  return orderError ? (
    <ProblemState problem={orderError} onRetry={() => void reloadOrder()} />
  ) : (
    <LoadingState />
  );
}
