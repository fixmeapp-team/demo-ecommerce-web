import { useParams } from "react-router";
import { useCategoryList } from "@/features/catalog/catalog-api";
import { NotFoundMessage } from "@/shared/components/NotFoundMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { LoadingState, ProblemState } from "@/shared/components/PageState";
import { useLanguage } from "@/shared/language/use-language";
import { CategoryForm } from "./CategoryForm";

/** `/admin/categories/new` and `/admin/categories/:categoryId`. The contract has no endpoint for one category. */
export function AdminCategoryPage() {
  const { texts } = useLanguage();
  const { categoryId } = useParams();
  const { data: categoryItems, error: categoryError, refetch: reloadCategories } = useCategoryList();
  if (categoryItems === undefined) {
    return categoryError ? (
      <ProblemState problem={categoryError} onRetry={() => void reloadCategories()} />
    ) : (
      <LoadingState />
    );
  }
  if (categoryId === undefined) {
    return (
      <>
        <PageHeading title={texts.adminCatalog.newCategory} />
        <CategoryForm categoryItems={categoryItems} />
      </>
    );
  }
  const loadedCategory = categoryItems.find((categoryItem) => categoryItem.id === categoryId);
  if (loadedCategory === undefined) return <NotFoundMessage />;
  return <CategoryForm key={categoryId} categoryItems={categoryItems} loadedCategory={loadedCategory} />;
}
