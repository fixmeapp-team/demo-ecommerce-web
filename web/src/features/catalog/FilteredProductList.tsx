import { useSearchParams } from "react-router";
import { ActionButton } from "@/shared/components/ActionButton";
import { EmptyState, LoadingState, LoadMoreButton, ProblemState } from "@/shared/components/PageState";
import { useLanguage } from "@/shared/language/use-language";
import { useProductList } from "./catalog-api";
import { readProductFilter, writeProductFilter, type ProductFilter } from "./product-filter";
import { ProductFilterForm } from "./ProductFilterForm";
import { GRID_CLASSES, ProductGrid } from "./ProductGrid";

type FilteredProductListProps = {
  /** Only products in these categories. */
  categoryIds?: string[];
};

/** Products with the search, prices and sorting of the address. */
export function FilteredProductList({ categoryIds }: FilteredProductListProps) {
  const { texts } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const productFilter = readProductFilter(searchParams);
  const productList = useProductList({
    ...productFilter,
    ...(categoryIds === undefined ? {} : { categoryIds }),
  });
  const { minPrice, maxPrice } = productFilter;

  const changeFilter = (changedPart: Partial<ProductFilter>) =>
    setSearchParams(writeProductFilter({ ...productFilter, ...changedPart }), { preventScrollReset: true });

  const renderProducts = () => {
    if (productList.items === undefined) {
      return productList.listError ? (
        <ProblemState problem={productList.listError} onRetry={productList.reloadList} />
      ) : (
        <LoadingState blockCount={8} className={GRID_CLASSES} />
      );
    }
    if (productList.items.length === 0) {
      return (
        <EmptyState title={texts.catalog.noProducts}>
          {writeProductFilter(productFilter).size > 0 && (
            <ActionButton look="secondary" onClick={() => setSearchParams({})}>
              {texts.catalog.clearFilters}
            </ActionButton>
          )}
        </EmptyState>
      );
    }
    return (
      <>
        <ProductGrid productItems={productList.items} />
        <LoadMoreButton {...productList} onLoadMore={() => void productList.loadMore()} />
      </>
    );
  };

  return (
    <>
      <ProductFilterForm
        key={`${minPrice}-${maxPrice}`}
        productFilter={productFilter}
        onFilterChange={changeFilter}
      />
      {renderProducts()}
    </>
  );
}
