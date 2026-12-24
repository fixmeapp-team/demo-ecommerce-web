import { Link, useSearchParams } from "react-router";
import { useMarketList } from "@/features/admin-market/market-list";
import { listCategoryIds } from "@/features/catalog/category-tree";
import type { AdminProduct, Market, ProductListing } from "@/shared/api/contract-models";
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

/** The filter and the columns need the markets, so they are loaded first. */
export function AdminProductListPage() {
  const { texts } = useLanguage();
  const { data: marketItems, error: marketError, refetch: reloadMarkets } = useMarketList();
  return (
    <>
      <PageHeading title={texts.adminCatalog.productsTitle}>
        <ButtonLink to="/products/new">{texts.adminCatalog.newProduct}</ButtonLink>
      </PageHeading>
      {marketItems !== undefined ? (
        <ProductList marketItems={marketItems} />
      ) : marketError ? (
        <ProblemState problem={marketError} onRetry={() => void reloadMarkets()} />
      ) : (
        <LoadingState />
      )}
    </>
  );
}

type ProductListProps = { marketItems: Market[] };

function ProductList({ marketItems }: ProductListProps) {
  const { texts, languageCode } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const productFilter = readAdminProductFilter(searchParams, marketItems);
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
            ...marketItems.map((market) => market.name),
            texts.adminCatalog.stock,
          ]}
        >
          {productList.items.map((productItem) => (
            <ProductRow
              key={productItem.id}
              marketItems={marketItems}
              namedMarket={productFilter.marketCode}
              productItem={productItem}
            />
          ))}
        </DataTable>
        <LoadMoreButton {...productList} onLoadMore={() => void productList.loadMore()} />
      </>
    );
  };

  return (
    <>
      <AdminProductFilterForm
        key={productFilter.searchText}
        categoryItems={categoryItems}
        marketItems={marketItems}
        productFilter={productFilter}
        onFilterChange={changeFilter}
      />
      {renderProducts()}
    </>
  );
}

type ProductRowProps = {
  productItem: AdminProduct;
  marketItems: Market[];
  /** The market whose name is shown, where the product has one there. */
  namedMarket: string | undefined;
};

function ProductRow({ productItem, marketItems, namedMarket }: ProductRowProps) {
  const { translate, languageCode } = useLanguage();
  return (
    <tr>
      <td>
        <div className="flex min-w-56 items-center gap-3">
          <ProductImage className="max-w-12 shrink-0" imageUrl={productItem.image_url} productName="" />
          <Link className="font-medium text-brand hover:underline" to={`/products/${productItem.id}`}>
            {getProductName(productItem, namedMarket)}
          </Link>
        </div>
      </td>
      <td className="whitespace-nowrap">{productItem.sku}</td>
      <td>{productItem.category && translate(productItem.category.name)}</td>
      {marketItems.map((market) => (
        <ListingCell key={market.code} productListing={findListing(productItem, market.code)} />
      ))}
      <td className="text-right">{formatNumber(productItem.stock_quantity, languageCode)}</td>
    </tr>
  );
}

type ListingCellProps = { productListing: ProductListing | undefined };

/** The price in one market, or that there is none. */
function ListingCell({ productListing }: ListingCellProps) {
  const { texts } = useLanguage();
  return (
    <td className="text-right whitespace-nowrap">
      {productListing === undefined ? (
        <span className="text-ink-soft">{texts.adminCatalog.notSold}</span>
      ) : (
        <>
          <MoneyText currencyCode={productListing.currency} exactAmount={productListing.price} />
          {!productListing.is_active && (
            <div className="mt-1">
              <StatusBadge tone="neutral">{texts.adminCatalog.stateHidden}</StatusBadge>
            </div>
          )}
        </>
      )}
    </td>
  );
}
