import { useParams } from "react-router";
import { hasProblemCode } from "@/shared/api/api-problem";
import { NotFoundMessage } from "@/shared/components/NotFoundMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { LoadingState, ProblemState } from "@/shared/components/PageState";
import { useLanguage } from "@/shared/language/use-language";
import { useAdminProduct } from "./admin-catalog-api";
import { ProductForm } from "./ProductForm";

export function NewProductPage() {
  const { texts } = useLanguage();
  return (
    <>
      <PageHeading title={texts.adminCatalog.newProduct} />
      <ProductForm />
    </>
  );
}

export function EditProductPage() {
  const { productId = "" } = useParams();
  const { data: loadedProduct, error: productError, refetch: reloadProduct } = useAdminProduct(productId);
  if (hasProblemCode(productError, "not_found")) return <NotFoundMessage />;
  if (loadedProduct === undefined) {
    return productError ? (
      <ProblemState problem={productError} onRetry={() => void reloadProduct()} />
    ) : (
      <LoadingState />
    );
  }
  return <ProductForm key={productId} loadedProduct={loadedProduct} />;
}
