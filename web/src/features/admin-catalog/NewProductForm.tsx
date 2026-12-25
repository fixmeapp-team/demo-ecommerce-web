import { useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router";
import type { Market } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { CheckboxField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { showToast } from "@/shared/components/toast-store";
import { LeaveGuard, SAVED_STATE } from "@/shared/form/LeaveGuard";
import { FORM_PROBLEM, showFormProblem } from "@/shared/form/show-form-problem";
import { useLanguage } from "@/shared/language/use-language";
import { createProduct, useReloadCatalog } from "./admin-catalog-api";
import { DetailFields } from "./DetailFields";
import { ListingFields } from "./ListingFields";
import {
  DETAIL_FIELDS,
  LISTING_FIELDS,
  makeCreateBody,
  makeDetailValues,
  makeListingValues,
  type ProductValues,
} from "./product-form";
import { ProductPart } from "./ProductPart";

type NewProductFormProps = { marketItems: Market[] };

/** One form for everything: a product cannot exist without a market. */
export function NewProductForm({ marketItems }: NewProductFormProps) {
  const { texts } = useLanguage();
  const navigate = useNavigate();
  const reloadCatalog = useReloadCatalog();
  const productForm = useForm<ProductValues>({
    defaultValues: {
      ...makeDetailValues(),
      listings: marketItems.map((market) => makeListingValues(market)),
    },
  });
  const { register, handleSubmit, setError, control, formState } = productForm;
  const listingItems = useWatch({ control, name: "listings" });

  const sendForm = handleSubmit(async (productValues) => {
    const createBody = makeCreateBody(productValues, marketItems);
    if (createBody.listings.length === 0) {
      setError(FORM_PROBLEM, { message: texts.adminCatalog.noMarketChosen });
      return;
    }
    try {
      const newProduct = await createProduct(createBody);
      showToast(texts.adminCatalog.saved);
      await navigate(`/products/${newProduct.id}`, { replace: true, state: SAVED_STATE });
      await reloadCatalog();
    } catch (thrownError) {
      showFormProblem(thrownError, {
        setError,
        texts,
        fieldNames: [
          ...DETAIL_FIELDS,
          ...marketItems.flatMap((_market, marketIndex) =>
            LISTING_FIELDS.map((fieldName) => `listings.${marketIndex}.${fieldName}` as const),
          ),
        ],
        // The API counts only the markets that were sent.
        renameField: (apiField) =>
          apiField.replace(/^listings\.(\d+)/, (_fullMatch, sentIndex: string) => {
            const sentCode = createBody.listings[Number(sentIndex)]?.market_code;
            return `listings.${marketItems.findIndex((market) => market.code === sentCode)}`;
          }),
      });
    }
  });

  const { formProblem } = formState.errors.root ?? {};
  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={sendForm}>
      {formProblem && <NoticeMessage tone="danger">{formProblem.message}</NoticeMessage>}
      <ProductPart title={texts.adminCatalog.details}>
        <DetailFields productForm={productForm} />
      </ProductPart>
      {marketItems.map((market, marketIndex) => (
        <ProductPart key={market.code} title={market.name}>
          <CheckboxField
            label={texts.adminCatalog.sellIn(market.name)}
            {...register(`listings.${marketIndex}.is_sold`)}
          />
          {listingItems[marketIndex]?.is_sold && (
            <ListingFields market={market} marketIndex={marketIndex} productForm={productForm} />
          )}
        </ProductPart>
      ))}
      <ActionButton className="self-start" isBusy={formState.isSubmitting} type="submit">
        {texts.adminCatalog.createProduct}
      </ActionButton>
      <LeaveGuard hasChanges={formState.isDirty} />
    </form>
  );
}
