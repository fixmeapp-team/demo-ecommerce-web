import { Link, useSearchParams } from "react-router";
import { listCategoryIds } from "@/features/catalog/category-tree";
import type { AdminProduct } from "@/shared/api/contract-models";
import { ActionButton, ButtonLink } from "@/shared/components/ActionButton";
import { DataTable } from "@/shared/components/DataTable";
import { MoneyText } from "@/shared/components/MoneyText";
import { PageHeading } from "@/shared/components/PageHeading";
import { EmptyState, LoadingState, LoadMoreButton, ProblemState } from "@/shared/components/PageState";
import { ProductImage } from "@/shared/components/ProductImage";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { formatNumber } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { useAdminCategoryList } from "./admin-category-list";
import { useAdminProductList } from "./admin-catalog-api";
import {
  readAdminProductFilter,
  writeAdminProductFilter,
  type AdminProductFilter,
} from "./admin-product-filter";
import { AdminProductFilterForm } from "./AdminProductFilterForm";
import { findListing, getProductName } from "./product-form";

export function AdminProductListPage() {
  const { texts, languageCode } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const productFilter = readAdminProductFilter(searchParams);
  const { data: categoryItems = [] } = useAdminCategoryList();
  const chosenCategory = categoryItems.find((categoryItem) => categoryItem.id === productFilter.categoryId);
  const productList = useAdminProductList({
    ...productFilter,
    categoryIds: chosenCategory && listCategoryIds(chosenCategory, categoryItems),
  });

  const changeFilter = (changedPart: Partial<AdminProductFilter>) =>
    setSearchParams(writeAdminProductFilter({ ...productFilter, ...changedPart }), {
      preventScrollReset: true,
    });

  const renderProducts = () => {
    if (productList.items === undefined) {
      return productList.listError ? (
        <ProblemState problem={productList.listError} onRetry={productList.reloadList} />
      ) : (
        <LoadingState />
      );
    }
    if (productList.items.length === 0) {
      return (
        <EmptyState title={texts.catalog.noProducts}>
          {writeAdminProductFilter(productFilter).size > 0 && (
            <ActionButton look="secondary" onClick={() => setSearchParams({})}>
              {texts.catalog.clearFilters}
            </ActionButton>
          )}
        </EmptyState>
      );
    }
    return (
      <>
        {productList.totalCount !== undefined && (
          <p className="mb-2 text-ink-soft">
            {texts.adminCatalog.productCount(
              productList.totalCount,
              formatNumber(productList.totalCount, languageCode),
            )}
          </p>
        )}
        <DataTable
          caption={texts.adminCatalog.productsTitle}
          columnTitles={[
            texts.adminCatalog.productColumn,
            texts.adminCatalog.sku,
            texts.adminCatalog.category,
            texts.adminCatalog.price,
            texts.adminCatalog.stock,
            texts.order.statusLabel,
          ]}
        >
          {productList.items.map((productItem) => (
            <ProductRow key={productItem.id} productItem={productItem} />
          ))}
        </DataTable>
        <LoadMoreButton {...productList} onLoadMore={() => void productList.loadMore()} />
      </>
    );
  };

  return (
    <>
      <PageHeading title={texts.adminCatalog.productsTitle}>
        <ButtonLink to="/products/new">{texts.adminCatalog.newProduct}</ButtonLink>
      </PageHeading>
      <AdminProductFilterForm
        key={productFilter.searchText}
        categoryItems={categoryItems}
        productFilter={productFilter}
        onFilterChange={changeFilter}
      />
      {renderProducts()}
    </>
  );
}

type ProductRowProps = { productItem: AdminProduct };

function ProductRow({ productItem }: ProductRowProps) {
  const { texts, translate, languageCode } = useLanguage();
  const productListing = findListing(productItem);
  const isOffered = productListing?.is_active === true;
  return (
    <tr>
      <td>
        <div className="flex min-w-56 items-center gap-3">
          <ProductImage className="max-w-12 shrink-0" imageUrl={productItem.image_url} productName="" />
          <Link className="font-medium text-brand hover:underline" to={`/products/${productItem.id}`}>
            {getProductName(productItem)}
          </Link>
        </div>
      </td>
      <td className="whitespace-nowrap">{productItem.sku}</td>
      <td>{productItem.category && translate(productItem.category.name)}</td>
      <td className="text-right whitespace-nowrap">
        {productListing && (
          <MoneyText currencyCode={productListing.currency} exactAmount={productListing.price} />
        )}
      </td>
      <td className="text-right">{formatNumber(productItem.stock_quantity, languageCode)}</td>
      <td>
        <StatusBadge tone={isOffered ? "brand" : "neutral"}>
          {isOffered ? texts.adminCatalog.stateShown : texts.adminCatalog.stateHidden}
        </StatusBadge>
      </td>
    </tr>
  );
}
