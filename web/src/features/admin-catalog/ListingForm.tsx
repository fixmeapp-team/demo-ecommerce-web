import { useState } from "react";
import { useForm } from "react-hook-form";
import type { AdminMarket, ProductListing } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PagePart } from "@/shared/components/PagePart";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { showToast } from "@/shared/components/toast-store";
import type { PartWatcher } from "@/shared/form/changed-parts";
import { showFormProblem } from "@/shared/form/show-form-problem";
import { useLanguage } from "@/shared/language/use-language";
import { removeListing, saveListing, useReloadCatalog } from "./admin-catalog-api";
import { DeleteButton } from "./DeleteButton";
import { ListingFields } from "./ListingFields";
import { LISTING_FIELDS, makeListingBody, makeListingValues, type ProductValues } from "./product-form";

const FIELD_NAMES = LISTING_FIELDS.map((fieldName) => `listings.0.${fieldName}` as const);

type ListingFormProps = {
  productId: string;
  market: AdminMarket;
  /** `undefined` where the product is not sold. */
  savedListing: ProductListing | undefined;
  onListingChange: (marketCode: string, newListing: ProductListing | undefined) => void;
  onPartChange: PartWatcher;
};

/** A saved product in one market. It is saved on its own, so a mistake in one never blocks another. */
export function ListingForm({
  productId,
  market,
  savedListing,
  onListingChange,
  onPartChange,
}: ListingFormProps) {
  const { texts } = useLanguage();
  const reloadCatalog = useReloadCatalog();
  const [isStarting, setIsStarting] = useState(false);
  const makeFormValues = (productListing?: ProductListing): Partial<ProductValues> => ({
    listings: [makeListingValues(market, productListing)],
  });
  const productForm = useForm<ProductValues>({ defaultValues: makeFormValues(savedListing) });
  const { handleSubmit, setError, reset, formState } = productForm;

  const sendForm = handleSubmit(async ({ listings: [listingValues] }) => {
    if (listingValues === undefined) return;
    try {
      const newListing = await saveListing(productId, market.code, makeListingBody(listingValues, market));
      reset(makeFormValues(newListing));
      setIsStarting(false);
      onListingChange(market.code, newListing);
      showToast(texts.adminCatalog.savedPart(market.name));
      await reloadCatalog();
    } catch (thrownError) {
      showFormProblem(thrownError, {
        setError,
        fieldNames: FIELD_NAMES,
        texts,
        renameField: (apiField) => `listings.0.${apiField}`,
      });
    }
  });

  const endSale = async () => {
    await removeListing(productId, market.code);
    reset(makeFormValues());
    onListingChange(market.code, undefined);
    await reloadCatalog();
  };

  const isShown = savedListing !== undefined || isStarting;
  const { formProblem } = formState.errors.root ?? {};
  return (
    <PagePart
      badges={!market.is_active && <StatusBadge tone="neutral">{texts.adminMarket.isClosed}</StatusBadge>}
      hasChanges={isShown && formState.isDirty}
      title={market.name}
      onPartChange={onPartChange}
    >
      {isShown ? (
        <form className="flex flex-col gap-4" noValidate onSubmit={sendForm}>
          {formProblem && <NoticeMessage tone="danger">{formProblem.message}</NoticeMessage>}
          <ListingFields market={market} marketIndex={0} productForm={productForm} />
          <div className="flex flex-wrap gap-3">
            <ActionButton isBusy={formState.isSubmitting} type="submit">
              {texts.adminCatalog.savePart(market.name)}
            </ActionButton>
            {savedListing === undefined ? (
              <ActionButton
                look="secondary"
                onClick={() => {
                  reset(makeFormValues());
                  setIsStarting(false);
                }}
              >
                {texts.adminCatalog.doNotSell}
              </ActionButton>
            ) : (
              <DeleteButton
                doneText={texts.adminCatalog.saleEnded(market.name)}
                explanation={texts.adminCatalog.endSaleText}
                label={texts.adminCatalog.endSale(market.name)}
                question={texts.adminCatalog.endSaleQuestion(market.name)}
                onDelete={endSale}
              />
            )}
          </div>
        </form>
      ) : (
        <>
          <p className="text-ink-soft">{texts.adminCatalog.notSoldHere}</p>
          <ActionButton className="self-start" look="secondary" onClick={() => setIsStarting(true)}>
            {texts.adminCatalog.sellIn(market.name)}
          </ActionButton>
        </>
      )}
    </PagePart>
  );
}
