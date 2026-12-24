import { useState } from "react";
import type { Product } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { MIN_QUANTITY, QuantityField } from "@/shared/components/QuantityField";
import { useLanguage } from "@/shared/language/use-language";
import { useCartActions } from "./use-cart";

type AddToCartProps = { productItem: Product };

export function AddToCart({ productItem }: AddToCartProps) {
  const { texts, translate } = useLanguage();
  const { addProduct } = useCartActions();
  const [quantity, setQuantity] = useState(MIN_QUANTITY);
  const [isAdding, setIsAdding] = useState(false);

  const handleAdd = async () => {
    setIsAdding(true);
    await addProduct(productItem.id, quantity);
    setIsAdding(false);
  };

  return (
    <div className="flex flex-wrap gap-3">
      <QuantityField
        label={texts.cart.quantityOf(translate(productItem.name))}
        quantity={quantity}
        onQuantityChange={setQuantity}
      />
      <ActionButton isBusy={isAdding} onClick={() => void handleAdd()}>
        {texts.cart.addProduct}
      </ActionButton>
    </div>
  );
}
