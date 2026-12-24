import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Navigate } from "react-router";
import type { Order } from "@/shared/api/contract-models";
import { LoadingState, ProblemState } from "@/shared/components/PageState";
import { sendOrderAttempt } from "./order-api";
import { forgetOrderAttempt, isOutcomeUnknown, type OrderAttempt } from "./order-attempt";

type OrderRecoveryProps = { openAttempt: OrderAttempt; onOrderPlaced: (placedOrder: Order) => void };

/** Finds the order whose answer was lost, by sending the same attempt again. */
export function OrderRecovery({ openAttempt, onOrderPlaced }: OrderRecoveryProps) {
  const {
    data: placedOrder,
    error: recoveryError,
    refetch: retryRecovery,
  } = useQuery({
    queryKey: ["order-recovery", openAttempt.attemptKey],
    queryFn: () => sendOrderAttempt(openAttempt),
    staleTime: Number.POSITIVE_INFINITY,
  });
  const isRefused = recoveryError !== null && !isOutcomeUnknown(recoveryError);

  useEffect(() => {
    if (placedOrder !== undefined) onOrderPlaced(placedOrder);
  }, [onOrderPlaced, placedOrder]);

  useEffect(() => {
    if (isRefused) forgetOrderAttempt();
  }, [isRefused]);

  // Refused: the order was never placed, and the cart was emptied some other way.
  if (isRefused) return <Navigate replace to="/cart" />;
  if (recoveryError) return <ProblemState problem={recoveryError} onRetry={() => void retryRecovery()} />;
  return <LoadingState />;
}
