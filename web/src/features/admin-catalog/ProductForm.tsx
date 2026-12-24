import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router";
import { ChangesLink } from "@/features/admin-change/ChangesLink";
import { useCategoryList } from "@/features/catalog/catalog-api";
import type { AdminProduct, UpdateProductRequest } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { CheckboxField, SelectField, TextField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { ProductImage } from "@/shared/components/ProductImage";
import { showToast } from "@/shared/components/toast-store";
import { makeTextRules } from "@/shared/form/form-rules";
import { LeaveGuard, SAVED_STATE } from "@/shared/form/LeaveGuard";
import { showFormProblem } from "@/shared/form/show-form-problem";
import { readWholeNumber } from "@/shared/form/whole-number";
import { formatNumber } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import {
  createProduct,
  deleteProduct,
  readAdminProduct,
  updateProduct,
  useReloadCatalog,
} from "./admin-catalog-api";
import { CategoryOptions } from "./CategoryOptions";
import { DeleteButton } from "./DeleteButton";
import {
  isImageAddress,
  makeChangeBody,
  makeCreateBody,
  makeProductValues,
  PRODUCT_FIELDS,
  PRODUCT_LIMITS,
  type ProductValues,
} from "./product-form";
import { TextPairFields } from "./TextPairFields";

type ProductFormProps = {
  /** Without it, a new product is created. */
  loadedProduct?: AdminProduct;
};

export function ProductForm({ loadedProduct }: ProductFormProps) {
  const { texts, translate, languageCode } = useLanguage();
  const navigate = useNavigate();
  const reloadCatalog = useReloadCatalog();
  const { data: categoryItems } = useCategoryList();
  // What the form was filled with: changes are measured against it.
  const [savedProduct, setSavedProduct] = useState(loadedProduct);
  // The newest stock that the admin has seen. It changes with every order.
  const [knownStock, setKnownStock] = useState(loadedProduct?.stock_quantity);
  const [waitingBody, setWaitingBody] = useState<UpdateProductRequest>();
  const { register, handleSubmit, setError, reset, control, formState } = useForm<ProductValues>({
    defaultValues: makeProductValues(loadedProduct),
  });
  const { errors: fieldErrors } = formState;
  const imageText = useWatch({ control, name: "image_url" }).trim();
  const savedValues = makeProductValues(savedProduct);

  const showProblem = (thrownError: unknown) =>
    showFormProblem(thrownError, { setError, fieldNames: PRODUCT_FIELDS, texts });

  const saveChanges = async (productId: string, changeBody: UpdateProductRequest) => {
    try {
      const changedProduct = await updateProduct(productId, changeBody);
      setSavedProduct(changedProduct);
      setKnownStock(changedProduct.stock_quantity);
      reset(makeProductValues(changedProduct));
      showToast(texts.adminCatalog.saved);
      await reloadCatalog();
    } catch (thrownError) {
      showProblem(thrownError);
    }
  };

  const sendForm = handleSubmit(async (productValues) => {
    if (savedProduct === undefined) {
      try {
        const newProduct = await createProduct(makeCreateBody(productValues));
        showToast(texts.adminCatalog.saved);
        await navigate(`/products/${newProduct.id}`, { replace: true, state: SAVED_STATE });
        await reloadCatalog();
      } catch (thrownError) {
        showProblem(thrownError);
      }
      return;
    }
    const changeBody = makeChangeBody(productValues, savedProduct);
    if (changeBody === undefined) {
      reset(makeProductValues(savedProduct));
      showToast(texts.adminCatalog.saved);
      return;
    }
    if (changeBody.stock_quantity !== undefined) {
      // The new stock replaces the old one, so look first whether something was sold meanwhile.
      try {
        const { stock_quantity: currentStock } = await readAdminProduct(savedProduct.id);
        if (currentStock !== knownStock) {
          setKnownStock(currentStock);
          setWaitingBody(changeBody);
          return;
        }
      } catch (thrownError) {
        showProblem(thrownError);
        return;
      }
    }
    await saveChanges(savedProduct.id, changeBody);
  });

  const makeNumberRules = (largestNumber: number) => ({
    validate: (numberText: string) =>
      readWholeNumber(numberText, largestNumber) !== undefined ||
      texts.adminCatalog.wrongNumber(formatNumber(largestNumber, languageCode)),
  });

  return (
    <>
      {savedProduct !== undefined && (
        <PageHeading title={translate(savedProduct.name)}>
          <ChangesLink targetId={savedProduct.id} />
          <DeleteButton
            explanation={texts.adminCatalog.deleteProductText}
            question={texts.adminCatalog.deleteProductQuestion}
            onDelete={async () => {
              await deleteProduct(savedProduct.id);
              await navigate("/products", { state: SAVED_STATE });
              await reloadCatalog();
            }}
          />
        </PageHeading>
      )}
      <form
        className="flex max-w-4xl flex-col gap-4 rounded-panel border border-line bg-surface p-4 sm:p-6"
        noValidate
        onSubmit={sendForm}
      >
        {fieldErrors.root?.formProblem && (
          <NoticeMessage tone="danger">{fieldErrors.root.formProblem.message}</NoticeMessage>
        )}
        <TextPairFields
          fieldName="name"
          label={texts.adminCatalog.name}
          maxLength={PRODUCT_LIMITS.textLength}
          pairErrors={fieldErrors.name}
          register={register}
          savedPair={savedValues.name}
        />
        <TextPairFields
          fieldName="description"
          isLong
          label={texts.adminCatalog.description}
          maxLength={PRODUCT_LIMITS.textLength}
          pairErrors={fieldErrors.description}
          register={register}
          savedPair={savedValues.description}
        />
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
            error={fieldErrors.price?.message}
            hint={texts.adminCatalog.priceHint}
            inputMode="numeric"
            label={texts.adminCatalog.price}
            {...register("price", makeNumberRules(PRODUCT_LIMITS.largestPrice))}
          />
          <TextField
            error={fieldErrors.stock_quantity?.message}
            hint={
              knownStock === undefined
                ? undefined
                : texts.adminCatalog.stockHint(formatNumber(knownStock, languageCode))
            }
            inputMode="numeric"
            label={texts.adminCatalog.stock}
            {...register("stock_quantity", makeNumberRules(PRODUCT_LIMITS.largestStock))}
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
        <CheckboxField
          hint={texts.adminCatalog.activeHint}
          label={texts.adminCatalog.activeLabel}
          {...register("is_active")}
        />
        <ActionButton className="self-start" isBusy={formState.isSubmitting} type="submit">
          {texts.form.save}
        </ActionButton>
      </form>
      <LeaveGuard hasChanges={formState.isDirty} />
      {waitingBody !== undefined && savedProduct !== undefined && (
        <ConfirmDialog
          confirmLabel={texts.adminCatalog.saveAnyway}
          title={texts.adminCatalog.stockChangedTitle}
          onClose={() => setWaitingBody(undefined)}
          onConfirm={() => {
            setWaitingBody(undefined);
            void saveChanges(savedProduct.id, waitingBody);
          }}
        >
          {texts.adminCatalog.stockChangedText(
            formatNumber(savedProduct.stock_quantity, languageCode),
            formatNumber(knownStock ?? 0, languageCode),
            formatNumber(waitingBody.stock_quantity ?? 0, languageCode),
          )}
        </ConfirmDialog>
      )}
    </>
  );
}
