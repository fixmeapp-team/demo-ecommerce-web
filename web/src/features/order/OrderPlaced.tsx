import { useEffect } from "react";
import { useNavigate } from "react-router";
import type { Order } from "@/shared/api/contract-models";
import { LoadingState } from "@/shared/components/PageState";
import { saveCheckoutDraft } from "./checkout-form";
import { useKeepOrder, useReloadCart } from "./order-api";
import { forgetOrderAttempt } from "./order-attempt";

type OrderPlacedProps = { placedOrder: Order };

/** What follows once the order is placed: forget the form, read the cart again, and go to the payment. */
export function OrderPlaced({ placedOrder }: OrderPlacedProps) {
  const navigate = useNavigate();
  const keepOrder = useKeepOrder();
  const reloadCart = useReloadCart();

  useEffect(() => {
    forgetOrderAttempt();
    saveCheckoutDraft(null);
    keepOrder(placedOrder);
    void reloadCart();
    void navigate(`/orders/${placedOrder.id}/pay`, { replace: true });
  }, [keepOrder, navigate, placedOrder, reloadCart]);

  return <LoadingState />;
}
