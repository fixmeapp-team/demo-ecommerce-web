import { useParams } from "react-router";
import { NotFoundMessage } from "@/shared/components/NotFoundMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { LoadingState, ProblemState } from "@/shared/components/PageState";
import { useLanguage } from "@/shared/language/use-language";
import { useCategoryList } from "./catalog-api";
import { listCategoryIds } from "./category-tree";
import { CategoryLinks } from "./CategoryLinks";
import { FilteredProductList } from "./FilteredProductList";

export function CategoryPage() {
  const { translate } = useLanguage();
  const { categorySlug } = useParams();
  const categoryQuery = useCategoryList();
  const categoryItems = categoryQuery.data;

  if (categoryItems === undefined) {
    return categoryQuery.error ? (
      <ProblemState problem={categoryQuery.error} onRetry={() => void categoryQuery.refetch()} />
    ) : (
      <LoadingState />
    );
  }

  const shownCategory = categoryItems.find((categoryItem) => categoryItem.slug === categorySlug);
  if (shownCategory === undefined) return <NotFoundMessage />;
  const [, ...childIds] = listCategoryIds(shownCategory, categoryItems);
  return (
    <>
      <PageHeading title={translate(shownCategory.name)} />
      {childIds.length > 0 && (
        <div className="mb-6">
          <CategoryLinks
            categoryItems={categoryItems.filter((categoryItem) => childIds.includes(categoryItem.id))}
          />
        </div>
      )}
      <FilteredProductList key={shownCategory.id} categoryIds={[shownCategory.id, ...childIds]} />
    </>
  );
}
