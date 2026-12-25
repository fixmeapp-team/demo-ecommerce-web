import { useState } from "react";
import { useForm } from "react-hook-form";
import type { AdminProduct, UpdateProductRequest } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PagePart } from "@/shared/components/PagePart";
import { showToast } from "@/shared/components/toast-store";
import type { PartWatcher } from "@/shared/form/changed-parts";
import { showFormProblem } from "@/shared/form/show-form-problem";
import { formatNumber } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { readAdminProduct, updateProduct, useReloadCatalog } from "./admin-catalog-api";
import { DetailFields } from "./DetailFields";
import { DETAIL_FIELDS, makeDetailChanges, makeDetailValues, type ProductValues } from "./product-form";

type DetailFormProps = { loadedProduct: AdminProduct; onPartChange: PartWatcher };

/** The part of a saved product that is the same in every market. */
export function DetailForm({ loadedProduct, onPartChange }: DetailFormProps) {
  const { texts, languageCode } = useLanguage();
  const reloadCatalog = useReloadCatalog();
  // What the form was filled with: changes are measured against it.
  const [savedProduct, setSavedProduct] = useState(loadedProduct);
  // The newest stock that the admin has seen. It changes with every order.
  const [knownStock, setKnownStock] = useState(loadedProduct.stock_quantity);
  const [waitingChanges, setWaitingChanges] = useState<UpdateProductRequest>();
  const productForm = useForm<ProductValues>({ defaultValues: makeDetailValues(loadedProduct) });
  const { handleSubmit, setError, reset, formState } = productForm;

  const showProblem = (thrownError: unknown) =>
    showFormProblem(thrownError, { setError, fieldNames: DETAIL_FIELDS, texts });

  const saveChanges = async (changeBody: UpdateProductRequest) => {
    try {
      const changedProduct = await updateProduct(savedProduct.id, changeBody);
      setSavedProduct(changedProduct);
      setKnownStock(changedProduct.stock_quantity);
      reset(makeDetailValues(changedProduct));
      showToast(texts.adminCatalog.savedPart(texts.adminCatalog.details));
      await reloadCatalog();
    } catch (thrownError) {
      showProblem(thrownError);
    }
  };

  const sendForm = handleSubmit(async (productValues) => {
    const changeBody = makeDetailChanges(productValues, savedProduct);
    if (changeBody === undefined) {
      reset(makeDetailValues(savedProduct));
      showToast(texts.adminCatalog.savedPart(texts.adminCatalog.details));
      return;
    }
    if (changeBody.stock_quantity !== undefined) {
      // The new stock replaces the old one, so look first whether something was sold meanwhile.
      try {
        const { stock_quantity: currentStock } = await readAdminProduct(savedProduct.id);
        if (currentStock !== knownStock) {
          setKnownStock(currentStock);
          setWaitingChanges(changeBody);
          return;
        }
      } catch (thrownError) {
        showProblem(thrownError);
        return;
      }
    }
    await saveChanges(changeBody);
  });

  const { formProblem } = formState.errors.root ?? {};
  return (
    <PagePart hasChanges={formState.isDirty} title={texts.adminCatalog.details} onPartChange={onPartChange}>
      <form className="flex flex-col gap-4" noValidate onSubmit={sendForm}>
        {formProblem && <NoticeMessage tone="danger">{formProblem.message}</NoticeMessage>}
        <DetailFields knownStock={knownStock} productForm={productForm} />
        <ActionButton className="self-start" isBusy={formState.isSubmitting} type="submit">
          {texts.adminCatalog.savePart(texts.adminCatalog.details)}
        </ActionButton>
      </form>
      {waitingChanges !== undefined && (
        <ConfirmDialog
          confirmLabel={texts.adminCatalog.saveAnyway}
          title={texts.adminCatalog.stockChangedTitle}
          onClose={() => setWaitingChanges(undefined)}
          onConfirm={() => {
            setWaitingChanges(undefined);
            void saveChanges(waitingChanges);
          }}
        >
          {texts.adminCatalog.stockChangedText(
            formatNumber(savedProduct.stock_quantity, languageCode),
            formatNumber(knownStock, languageCode),
            formatNumber(waitingChanges.stock_quantity ?? 0, languageCode),
          )}
        </ConfirmDialog>
      )}
    </PagePart>
  );
}
