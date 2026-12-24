import { useParams } from "react-router";
import { useMarketList } from "@/features/admin-market/market-list";
import { hasProblemCode } from "@/shared/api/api-problem";
import { NotFoundMessage } from "@/shared/components/NotFoundMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { LoadingState, ProblemState } from "@/shared/components/PageState";
import { useLanguage } from "@/shared/language/use-language";
import { useAdminProduct } from "./admin-catalog-api";
import { NewProductForm } from "./NewProductForm";
import { ProductEditor } from "./ProductEditor";

export function NewProductPage() {
  const { texts } = useLanguage();
  const { data: marketItems, error: marketError, refetch: reloadMarkets } = useMarketList();
  return (
    <>
      <PageHeading title={texts.adminCatalog.newProduct} />
      {marketItems !== undefined ? (
        <NewProductForm marketItems={marketItems} />
      ) : marketError ? (
        <ProblemState problem={marketError} onRetry={() => void reloadMarkets()} />
      ) : (
        <LoadingState />
      )}
    </>
  );
}

export function EditProductPage() {
  const { productId = "" } = useParams();
  const { data: loadedProduct, error: productError, refetch: reloadProduct } = useAdminProduct(productId);
  const { data: marketItems, error: marketError, refetch: reloadMarkets } = useMarketList();
  if (hasProblemCode(productError, "not_found")) return <NotFoundMessage />;
  if (loadedProduct !== undefined && marketItems !== undefined) {
    return <ProductEditor key={productId} loadedProduct={loadedProduct} marketItems={marketItems} />;
  }
  const loadError = productError ?? marketError;
  if (loadError === null) return <LoadingState />;
  return (
    <ProblemState
      problem={loadError}
      onRetry={() => {
        void reloadProduct();
        void reloadMarkets();
      }}
    />
  );
}
