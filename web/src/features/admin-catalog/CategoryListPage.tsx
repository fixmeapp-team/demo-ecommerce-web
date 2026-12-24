import { Link } from "react-router";
import { useCategoryList } from "@/features/catalog/catalog-api";
import { buildCategoryTree } from "@/features/catalog/category-tree";
import type { Category } from "@/shared/api/contract-models";
import { ButtonLink } from "@/shared/components/ActionButton";
import { DataTable } from "@/shared/components/DataTable";
import { PageHeading } from "@/shared/components/PageHeading";
import { EmptyState, LoadingState, ProblemState } from "@/shared/components/PageState";
import { useLanguage } from "@/shared/language/use-language";

export function CategoryListPage() {
  const { texts } = useLanguage();
  const { data: categoryItems, error: categoryError, refetch: reloadCategories } = useCategoryList();

  const renderCategories = () => {
    if (categoryItems === undefined) {
      return categoryError ? (
        <ProblemState problem={categoryError} onRetry={() => void reloadCategories()} />
      ) : (
        <LoadingState />
      );
    }
    if (categoryItems.length === 0) return <EmptyState title={texts.adminCatalog.noCategories} />;
    return (
      <DataTable
        caption={texts.adminCatalog.categoriesTitle}
        columnTitles={[texts.adminCatalog.name, texts.adminCatalog.slug, texts.adminCatalog.position]}
      >
        {buildCategoryTree(categoryItems).flatMap(({ category: topCategory, childItems }) => [
          <CategoryRow key={topCategory.id} categoryItem={topCategory} />,
          ...childItems.map((childCategory) => (
            <CategoryRow key={childCategory.id} categoryItem={childCategory} isChild />
          )),
        ])}
      </DataTable>
    );
  };

  return (
    <>
      <PageHeading title={texts.adminCatalog.categoriesTitle}>
        <ButtonLink to="/admin/categories/new">{texts.adminCatalog.newCategory}</ButtonLink>
      </PageHeading>
      {renderCategories()}
    </>
  );
}

type CategoryRowProps = { categoryItem: Category; isChild?: boolean };

function CategoryRow({ categoryItem, isChild = false }: CategoryRowProps) {
  const { translate } = useLanguage();
  return (
    <tr>
      <td>
        <Link
          className={`font-medium text-brand hover:underline ${isChild ? "ml-6" : ""}`}
          to={`/admin/categories/${categoryItem.id}`}
        >
          {translate(categoryItem.name)}
        </Link>
      </td>
      <td>{categoryItem.slug}</td>
      <td>{categoryItem.position}</td>
    </tr>
  );
}
