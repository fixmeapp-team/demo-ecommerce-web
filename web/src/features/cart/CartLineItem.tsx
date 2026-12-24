import { Link } from "react-router";
import { ActionButton } from "@/shared/components/ActionButton";
import { MoneyText } from "@/shared/components/MoneyText";
import { ProductImage } from "@/shared/components/ProductImage";
import { QuantityField } from "@/shared/components/QuantityField";
import { useLanguage } from "@/shared/language/use-language";
import { canOrderLine, useCartActions, type CartLine } from "./use-cart";

type CartLineItemProps = { cartLine: CartLine; currencyCode: string };

export function CartLineItem({ cartLine, currencyCode }: CartLineItemProps) {
  const { texts } = useLanguage();
  const { changeQuantity, removeLine } = useCartActions();
  const { productId, productName, imageUrl, quantity, unitPrice, availableQuantity } = cartLine;
  const isAvailable = availableQuantity > 0;
  const shownName = productName ?? texts.cart.unknownProduct;

  return (
    <li className="flex gap-4 p-4">
      <ProductImage className="max-w-20 shrink-0 self-start sm:max-w-24" imageUrl={imageUrl} productName="" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {isAvailable ? (
          <Link
            className="font-medium wrap-anywhere hover:text-brand hover:underline"
            to={`/products/${productId}`}
          >
            {shownName}
          </Link>
        ) : (
          <span className="font-medium wrap-anywhere text-ink-soft">{shownName}</span>
        )}
        {productName !== null && (
          <MoneyText className="text-sm text-ink-soft" currencyCode={currencyCode} exactAmount={unitPrice} />
        )}
        {!canOrderLine(cartLine) && (
          <p className="font-medium text-danger">
            {isAvailable ? texts.cart.onlyLeft(availableQuantity) : texts.cart.unavailable}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {isAvailable && (
            <QuantityField
              label={texts.cart.quantityOf(shownName)}
              quantity={quantity}
              onQuantityChange={(newQuantity) => changeQuantity(cartLine, newQuantity)}
            />
          )}
          {isAvailable && availableQuantity < quantity && (
            <ActionButton look="secondary" onClick={() => changeQuantity(cartLine, availableQuantity)}>
              {texts.cart.takeAvailable(availableQuantity)}
            </ActionButton>
          )}
          <button
            aria-label={texts.cart.removeProduct(shownName)}
            className="min-h-11 text-danger underline underline-offset-4"
            type="button"
            onClick={() => removeLine(cartLine)}
          >
            {texts.cart.remove}
          </button>
          {productName !== null && (
            <MoneyText
              className="ml-auto font-bold"
              currencyCode={currencyCode}
              exactAmount={unitPrice * quantity}
            />
          )}
        </div>
      </div>
    </li>
  );
}
