import { Link, useParams } from "react-router";
import { AddToCart } from "@/features/cart/AddToCart";
import { hasProblemCode } from "@/shared/api/api-problem";
import { MoneyText } from "@/shared/components/MoneyText";
import { NotFoundMessage } from "@/shared/components/NotFoundMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { LoadingState, ProblemState } from "@/shared/components/PageState";
import { ProductImage } from "@/shared/components/ProductImage";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { useLanguage } from "@/shared/language/use-language";
import { useProductItem } from "./catalog-api";

export function ProductPage() {
  const { texts, translate } = useLanguage();
  const { productId = "" } = useParams();
  const { data: productItem, error: productError, refetch: reloadProduct } = useProductItem(productId);

  // Checked first: a product that was hidden since it was loaded is gone.
  if (hasProblemCode(productError, "not_found")) return <NotFoundMessage />;
  if (productItem === undefined) {
    return productError ? (
      <ProblemState problem={productError} onRetry={() => void reloadProduct()} />
    ) : (
      <LoadingState blockCount={2} className="grid gap-8 md:grid-cols-2" />
    );
  }

  return (
    <article className="grid gap-8 md:grid-cols-2">
      <ProductImage imageUrl={productItem.image_url} productName={translate(productItem.name)} />
      <div className="flex flex-col items-start gap-4">
        {productItem.category && (
          <Link
            className="text-brand underline underline-offset-4"
            to={`/categories/${productItem.category.slug}`}
          >
            {translate(productItem.category.name)}
          </Link>
        )}
        <PageHeading title={translate(productItem.name)} />
        <MoneyText className="-mt-4 text-2xl font-bold text-brand" dongAmount={productItem.price} />
        <StatusBadge tone={productItem.is_in_stock ? "brand" : "neutral"}>
          {productItem.is_in_stock ? texts.catalog.inStock : texts.catalog.outOfStock}
        </StatusBadge>
        {productItem.is_in_stock && <AddToCart key={productItem.id} productItem={productItem} />}
        {productItem.description && (
          <p className="max-w-prose wrap-anywhere whitespace-pre-line">
            {translate(productItem.description)}
          </p>
        )}
        <p className="text-sm text-ink-soft">
          {texts.catalog.productCode}: {productItem.sku}
        </p>
      </div>
    </article>
  );
}
