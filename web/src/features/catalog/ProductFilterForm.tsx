import { useState, type SyntheticEvent } from "react";
import { ActionButton } from "@/shared/components/ActionButton";
import { SelectField, TextField } from "@/shared/components/FormField";
import { formatNumber } from "@/shared/format/format-value";
import type { InterfaceTexts } from "@/shared/language/text-en";
import { useLanguage } from "@/shared/language/use-language";
import { PRODUCT_SORTS, readAmount, type ProductFilter, type ProductSort } from "./product-filter";

type ProductFilterFormProps = {
  productFilter: ProductFilter;
  onFilterChange: (changedPart: Partial<ProductFilter>) => void;
};

function getSortLabel(sortOrder: ProductSort, texts: InterfaceTexts): string {
  const sortLabelMap: Record<ProductSort, string> = {
    "-created_at": texts.catalog.sortNewest,
    price: texts.catalog.sortCheapest,
    "-price": texts.catalog.sortDearest,
    name: texts.catalog.sortName,
  };
  return sortLabelMap[sortOrder];
}

/** Price range and sorting. Give it a `key` made of the prices, so that Back also changes the fields. */
export function ProductFilterForm({ productFilter, onFilterChange }: ProductFilterFormProps) {
  const { texts, languageCode } = useLanguage();
  const showAmount = (dongAmount: number | undefined) =>
    dongAmount === undefined ? "" : formatNumber(dongAmount, languageCode);
  const [minText, setMinText] = useState(showAmount(productFilter.minPrice));
  const [maxText, setMaxText] = useState(showAmount(productFilter.maxPrice));
  const [priceErrors, setPriceErrors] = useState<{ minError?: string; maxError?: string }>({});

  const applyPrices = (submitEvent: SyntheticEvent) => {
    submitEvent.preventDefault();
    const [minPrice, maxPrice] = [readAmount(minText), readAmount(maxText)];
    const foundErrors: typeof priceErrors = {};
    if (minText.trim() !== "" && minPrice === undefined) foundErrors.minError = texts.catalog.wrongPrice;
    if (maxText.trim() !== "" && maxPrice === undefined) foundErrors.maxError = texts.catalog.wrongPrice;
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      foundErrors.maxError = texts.catalog.wrongPriceRange;
    }
    setPriceErrors(foundErrors);
    if (Object.keys(foundErrors).length === 0) onFilterChange({ minPrice, maxPrice });
  };

  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <form className="flex flex-wrap items-start gap-3" noValidate onSubmit={applyPrices}>
        <TextField
          className="w-36 max-w-[calc(50%-0.375rem)]"
          error={priceErrors.minError}
          inputMode="numeric"
          label={texts.catalog.minPrice}
          value={minText}
          onChange={(changeEvent) => setMinText(changeEvent.target.value)}
        />
        <TextField
          className="w-36 max-w-[calc(50%-0.375rem)]"
          error={priceErrors.maxError}
          inputMode="numeric"
          label={texts.catalog.maxPrice}
          value={maxText}
          onChange={(changeEvent) => setMaxText(changeEvent.target.value)}
        />
        <ActionButton className="sm:mt-7" look="secondary" type="submit">
          {texts.catalog.applyPrices}
        </ActionButton>
      </form>
      <SelectField
        className="w-48"
        label={texts.catalog.sortLabel}
        value={productFilter.sortOrder}
        onChange={(changeEvent) => onFilterChange({ sortOrder: changeEvent.target.value as ProductSort })}
      >
        {PRODUCT_SORTS.map((sortOrder) => (
          <option key={sortOrder} value={sortOrder}>
            {getSortLabel(sortOrder, texts)}
          </option>
        ))}
      </SelectField>
    </div>
  );
}
