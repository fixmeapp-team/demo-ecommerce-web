import { Link } from "react-router";
import type { Product } from "@/shared/api/contract-models";
import { MoneyText } from "@/shared/components/MoneyText";
import { ProductImage } from "@/shared/components/ProductImage";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { useLanguage } from "@/shared/language/use-language";

export const GRID_CLASSES = "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4";

type ProductGridProps = { productItems: Product[] };

export function ProductGrid({ productItems }: ProductGridProps) {
  return (
    <ul className={GRID_CLASSES}>
      {productItems.map((productItem) => (
        <li key={productItem.id}>
          <ProductCard productItem={productItem} />
        </li>
      ))}
    </ul>
  );
}

type ProductCardProps = { productItem: Product };

function ProductCard({ productItem }: ProductCardProps) {
  const { texts } = useLanguage();
  return (
    <Link
      className="flex h-full flex-col gap-2 rounded-panel border border-line bg-surface p-3 transition-colors hover:border-brand"
      to={`/products/${productItem.id}`}
    >
      <ProductImage imageUrl={productItem.image_url} productName="" />
      <span className="line-clamp-3 font-medium wrap-anywhere">{productItem.name}</span>
      <span className="mt-auto flex flex-wrap items-center gap-2">
        <MoneyText
          className="font-bold text-brand"
          currencyCode={productItem.currency}
          exactAmount={productItem.price}
        />
        {!productItem.is_in_stock && <StatusBadge tone="neutral">{texts.catalog.outOfStock}</StatusBadge>}
      </span>
    </Link>
  );
}
