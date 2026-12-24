import { Link } from "react-router";
import { ButtonLink } from "@/shared/components/ActionButton";
import { EmptyState, LoadingState, ProblemState } from "@/shared/components/PageState";
import { useLanguage } from "@/shared/language/use-language";
import { useCategoryList, useProductList } from "./catalog-api";
import { buildCategoryTree } from "./category-tree";
import { CategoryLinks } from "./CategoryLinks";
import { readProductFilter } from "./product-filter";
import { GRID_CLASSES, ProductGrid } from "./ProductGrid";

const NEWEST_COUNT = 8;
const NEWEST_FILTER = readProductFilter(new URLSearchParams());

export function HomePage() {
  const { texts, translate } = useLanguage();
  const { data: categoryItems = [] } = useCategoryList();
  const newestList = useProductList({ ...NEWEST_FILTER, pageSize: NEWEST_COUNT });
  return (
    <div className="flex flex-col gap-10">
      <title>{texts.shopName}</title>
      <section className="rounded-panel bg-brand px-6 py-10 text-white sm:px-10">
        <h1 className="text-3xl font-bold sm:text-4xl">{texts.catalog.welcomeTitle}</h1>
        <p className="mt-2 max-w-prose">{texts.catalog.welcomeText}</p>
      </section>

      {categoryItems.length > 0 && (
        <section className="flex flex-col gap-5">
          <h2 className="text-xl font-bold">{texts.catalog.categoryNavigation}</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {buildCategoryTree(categoryItems).map(({ category, childItems }) => (
              <div key={category.id} className="flex flex-col gap-3">
                <h3 className="font-semibold">
                  <Link className="hover:text-brand hover:underline" to={`/categories/${category.slug}`}>
                    {translate(category.name)}
                  </Link>
                </h3>
                <CategoryLinks categoryItems={childItems} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{texts.catalog.newestProducts}</h2>
          <ButtonLink look="plain" to="/products">
            {texts.catalog.allProducts}
          </ButtonLink>
        </div>
        {newestList.items === undefined && newestList.listError && (
          <ProblemState problem={newestList.listError} onRetry={newestList.reloadList} />
        )}
        {newestList.items === undefined && !newestList.listError && (
          <LoadingState blockCount={NEWEST_COUNT} className={GRID_CLASSES} />
        )}
        {newestList.items?.length === 0 && <EmptyState title={texts.catalog.noProducts} />}
        {newestList.items && <ProductGrid productItems={newestList.items} />}
      </section>
    </div>
  );
}
