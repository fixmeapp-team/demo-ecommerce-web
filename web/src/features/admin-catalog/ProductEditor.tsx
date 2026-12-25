import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import { ChangesLink } from "@/features/admin-change/ChangesLink";
import type { AdminProduct, Market, ProductListing } from "@/shared/api/contract-models";
import { PageHeading } from "@/shared/components/PageHeading";
import { LeaveGuard, SAVED_STATE } from "@/shared/form/LeaveGuard";
import { useLanguage } from "@/shared/language/use-language";
import { deleteProduct, useReloadCatalog } from "./admin-catalog-api";
import { DeleteButton } from "./DeleteButton";
import { DetailForm } from "./DetailForm";
import { ListingForm } from "./ListingForm";
import { findListing, getProductName } from "./product-form";

type ProductEditorProps = { loadedProduct: AdminProduct; marketItems: Market[] };

/** A saved product: its details, and one part for each market. Each of them is saved on its own. */
export function ProductEditor({ loadedProduct, marketItems }: ProductEditorProps) {
  const { texts } = useLanguage();
  const navigate = useNavigate();
  const reloadCatalog = useReloadCatalog();
  const [shownProduct, setShownProduct] = useState(loadedProduct);
  const [changedParts, setChangedParts] = useState<string[]>([]);

  const watchPart = useCallback(
    (partTitle: string, hasChanges: boolean) =>
      setChangedParts((oldParts) => {
        if (oldParts.includes(partTitle) === hasChanges) return oldParts;
        return hasChanges ? [...oldParts, partTitle] : oldParts.filter((oldTitle) => oldTitle !== partTitle);
      }),
    [],
  );

  const replaceListing = (marketCode: string, newListing: ProductListing | undefined) =>
    setShownProduct((oldProduct) => ({
      ...oldProduct,
      listings: marketItems.flatMap((market) => {
        const keptListing = market.code === marketCode ? newListing : findListing(oldProduct, market.code);
        return keptListing ?? [];
      }),
    }));

  return (
    <>
      <PageHeading title={getProductName(shownProduct)}>
        <ChangesLink targetId={shownProduct.id} />
        <DeleteButton
          explanation={texts.adminCatalog.deleteProductText}
          question={texts.adminCatalog.deleteProductQuestion}
          onDelete={async () => {
            await deleteProduct(shownProduct.id);
            await navigate("/products", { state: SAVED_STATE });
            await reloadCatalog();
          }}
        />
      </PageHeading>
      <div className="flex flex-col gap-4">
        <p className="text-ink-soft">{texts.adminCatalog.partsHint}</p>
        <DetailForm loadedProduct={loadedProduct} onPartChange={watchPart} />
        {marketItems.map((market) => (
          <ListingForm
            key={market.code}
            market={market}
            productId={shownProduct.id}
            savedListing={findListing(shownProduct, market.code)}
            onListingChange={replaceListing}
            onPartChange={watchPart}
          />
        ))}
      </div>
      <LeaveGuard changedParts={changedParts} hasChanges={changedParts.length > 0} />
    </>
  );
}
