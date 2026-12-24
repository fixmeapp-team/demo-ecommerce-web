import { useState } from "react";
import { useLanguage } from "@/shared/language/use-language";

/** `quantity` of a cart item in the contract. */
export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 99;

type QuantityFieldProps = {
  /** Names the field for screen readers, with the product: "Quantity of Speaker". */
  label: string;
  quantity: number;
  onQuantityChange: (newQuantity: number) => void;
};

const STEP_CLASSES =
  "size-11 text-xl disabled:cursor-not-allowed disabled:text-line-strong hover:bg-brand-soft";

/** A number from 1 to 99. A typed value counts when the field is left; a wrong one is undone. */
export function QuantityField({ label, quantity, onQuantityChange }: QuantityFieldProps) {
  const { texts } = useLanguage();
  const [draftText, setDraftText] = useState<string | null>(null);

  const applyDraft = () => {
    if (draftText === null) return;
    const typedQuantity = /^\d+$/.test(draftText) ? Number(draftText) : Number.NaN;
    setDraftText(null);
    if (typedQuantity >= MIN_QUANTITY && typedQuantity <= MAX_QUANTITY && typedQuantity !== quantity) {
      onQuantityChange(typedQuantity);
    }
  };

  return (
    <div
      aria-label={label}
      className="inline-flex w-fit items-center overflow-hidden rounded-control border border-line-strong bg-surface"
      role="group"
    >
      <button
        aria-label={texts.common.decrease}
        className={STEP_CLASSES}
        disabled={quantity <= MIN_QUANTITY}
        type="button"
        onClick={() => onQuantityChange(quantity - 1)}
      >
        −
      </button>
      <input
        aria-label={label}
        className="h-11 w-12 border-x border-line text-center"
        inputMode="numeric"
        value={draftText ?? quantity}
        onBlur={applyDraft}
        onChange={(changeEvent) => setDraftText(changeEvent.target.value.trim())}
        onKeyDown={(keyEvent) => {
          if (keyEvent.key !== "Enter") return;
          keyEvent.preventDefault();
          applyDraft();
        }}
      />
      <button
        aria-label={texts.common.increase}
        className={STEP_CLASSES}
        disabled={quantity >= MAX_QUANTITY}
        type="button"
        onClick={() => onQuantityChange(quantity + 1)}
      >
        +
      </button>
    </div>
  );
}
