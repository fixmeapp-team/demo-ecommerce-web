import { useState } from "react";
import { Navigate } from "react-router";
import { useCurrentUser } from "@/features/account/account-api";
import { canOrderLine, useCart } from "@/features/cart/use-cart";
import type { Order } from "@/shared/api/contract-models";
import { PageHeading } from "@/shared/components/PageHeading";
import { LoadingState, ProblemState } from "@/shared/components/PageState";
import { useLanguage } from "@/shared/language/use-language";
import { CheckoutForm } from "./CheckoutForm";
import { readOrderAttempt } from "./order-attempt";
import { OrderPlaced } from "./OrderPlaced";
import { OrderRecovery } from "./OrderRecovery";

/** Inside `RequireSignIn`, so the user is loaded. */
export function CheckoutPage() {
  const { texts } = useLanguage();
  const { currentUser } = useCurrentUser();
  const { cartLines, totalPrice, currencyCode, cartError, reloadCart } = useCart();
  const [placedOrder, setPlacedOrder] = useState<Order>();
  if (currentUser === undefined) return null;

  const renderContent = () => {
    // First of all: placing the order empties the cart, which must not lead back to it.
    if (placedOrder !== undefined) return <OrderPlaced placedOrder={placedOrder} />;
    if (cartLines === undefined) {
      return cartError ? <ProblemState problem={cartError} onRetry={reloadCart} /> : <LoadingState />;
    }
    if (cartLines.length === 0) {
      // An empty cart after an order without an answer: it was probably placed.
      const openAttempt = readOrderAttempt(currentUser.id);
      return openAttempt ? (
        <OrderRecovery openAttempt={openAttempt} onOrderPlaced={setPlacedOrder} />
      ) : (
        <Navigate replace to="/cart" />
      );
    }
    if (!cartLines.every(canOrderLine)) return <Navigate replace to="/cart" />;
    return (
      <CheckoutForm
        cartLines={cartLines}
        currentUser={currentUser}
        totalPrice={totalPrice}
        currencyCode={currencyCode}
        onOrderPlaced={setPlacedOrder}
      />
    );
  };

  return (
    <>
      <PageHeading title={texts.checkout.title} />
      {renderContent()}
    </>
  );
}
