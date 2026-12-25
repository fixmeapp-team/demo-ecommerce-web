import { useState } from "react";
import { ActionButton, ButtonLink } from "@/shared/components/ActionButton";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { MoneyText } from "@/shared/components/MoneyText";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { EmptyState, LoadingState, ProblemState } from "@/shared/components/PageState";
import { useLanguage } from "@/shared/language/use-language";
import { CartLineItem } from "./CartLineItem";
import { OtherCartHint } from "./OtherCartHint";
import { canOrderLine, useCart, useCartActions } from "./use-cart";

export function CartPage() {
  const { texts } = useLanguage();
  const { cartLines, totalPrice, currencyCode, cartError, reloadCart } = useCart();
  const { emptyCart } = useCartActions();
  const [isAskingEmpty, setIsAskingEmpty] = useState(false);

  if (cartLines === undefined) {
    return (
      <>
        <PageHeading title={texts.cart.title} />
        {cartError ? <ProblemState problem={cartError} onRetry={reloadCart} /> : <LoadingState />}
      </>
    );
  }
  if (cartLines.length === 0) {
    return (
      <>
        <PageHeading title={texts.cart.title} />
        <OtherCartHint />
        <EmptyState title={texts.cart.isEmpty}>
          <ButtonLink to="/products">{texts.cart.startShopping}</ButtonLink>
        </EmptyState>
      </>
    );
  }

  const canCheckOut = cartLines.every(canOrderLine);
  return (
    <>
      <PageHeading title={texts.cart.title}>
        <ActionButton look="plain" onClick={() => setIsAskingEmpty(true)}>
          {texts.cart.emptyCart}
        </ActionButton>
      </PageHeading>
      <OtherCartHint />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
          {cartLines.map((cartLine) => (
            <CartLineItem key={cartLine.lineId} cartLine={cartLine} currencyCode={currencyCode} />
          ))}
        </ul>
        <section
          aria-label={texts.cart.total}
          className="flex flex-col gap-4 rounded-panel border border-line bg-surface p-4"
        >
          <p className="flex flex-wrap items-baseline justify-between gap-2 font-semibold">
            {texts.cart.total}
            <MoneyText
              className="text-2xl font-bold text-brand"
              currencyCode={currencyCode}
              exactAmount={totalPrice}
            />
          </p>
          {canCheckOut ? (
            <ButtonLink to="/checkout">{texts.cart.checkOut}</ButtonLink>
          ) : (
            <NoticeMessage tone="warning">{texts.cart.fixFirst}</NoticeMessage>
          )}
        </section>
      </div>
      {isAskingEmpty && (
        <ConfirmDialog
          confirmLabel={texts.cart.emptyCart}
          isDangerous
          title={texts.cart.emptyTitle}
          onClose={() => setIsAskingEmpty(false)}
          onConfirm={() => {
            setIsAskingEmpty(false);
            emptyCart();
          }}
        >
          {texts.cart.emptyText}
        </ConfirmDialog>
      )}
    </>
  );
}
