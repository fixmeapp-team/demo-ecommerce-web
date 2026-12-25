import { useWatch, type UseFormReturn } from "react-hook-form";
import { SelectField, TextField } from "@/shared/components/FormField";
import { ProductImage } from "@/shared/components/ProductImage";
import { makeTextRules } from "@/shared/form/form-rules";
import { readWholeNumber } from "@/shared/form/whole-number";
import { formatNumber } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { useAdminCategoryList } from "./admin-category-list";
import { CategoryOptions } from "./CategoryOptions";
import { isImageAddress, PRODUCT_LIMITS, type ProductValues } from "./product-form";

type DetailFieldsProps = {
  productForm: UseFormReturn<ProductValues>;
  /** The newest stock that the admin has seen. */
  knownStock?: number;
};

/** What is the same in every market. */
export function DetailFields({ productForm, knownStock }: DetailFieldsProps) {
  const { texts, languageCode } = useLanguage();
  const { data: categoryItems } = useAdminCategoryList();
  const { register, control, formState } = productForm;
  const { errors: fieldErrors } = formState;
  const imageText = useWatch({ control, name: "image_url" }).trim();
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          error={fieldErrors.sku?.message}
          hint={texts.adminCatalog.skuHint}
          label={texts.adminCatalog.sku}
          {...register("sku", makeTextRules(texts, PRODUCT_LIMITS.skuLength))}
        />
        <SelectField
          // The options arrive later than the form: a new key lets the field find its value.
          key={categoryItems === undefined ? "loading" : "loaded"}
          error={fieldErrors.category_id?.message}
          label={texts.adminCatalog.category}
          {...register("category_id", { required: texts.form.required })}
        >
          <option value="">{texts.adminCatalog.chooseCategory}</option>
          <CategoryOptions categoryItems={categoryItems ?? []} />
        </SelectField>
        <TextField
          error={fieldErrors.stock_quantity?.message}
          hint={
            knownStock === undefined
              ? undefined
              : texts.adminCatalog.stockHint(formatNumber(knownStock, languageCode))
          }
          inputMode="numeric"
          label={texts.adminCatalog.stock}
          {...register("stock_quantity", {
            validate: (numberText) =>
              readWholeNumber(numberText, PRODUCT_LIMITS.largestStock) !== undefined ||
              texts.adminCatalog.wrongNumber(formatNumber(PRODUCT_LIMITS.largestStock, languageCode)),
          })}
        />
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <TextField
          className="min-w-60 flex-1"
          error={fieldErrors.image_url?.message}
          hint={texts.adminCatalog.imageHint}
          inputMode="url"
          isOptional
          label={texts.adminCatalog.imageAddress}
          {...register("image_url", {
            ...makeTextRules(texts, PRODUCT_LIMITS.imageLength, { isRequired: false }),
            validate: (addressText) =>
              addressText.trim() === "" ||
              isImageAddress(addressText.trim()) ||
              texts.adminCatalog.wrongAddress,
          })}
        />
        <ProductImage
          className="max-w-32"
          imageUrl={isImageAddress(imageText) ? imageText : null}
          productName={texts.adminCatalog.imagePreview}
        />
      </div>
    </>
  );
}
