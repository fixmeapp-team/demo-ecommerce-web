import { Link, useSearchParams } from "react-router";
import { useCategoryList } from "@/features/catalog/catalog-api";
import { buildCategoryTree } from "@/features/catalog/category-tree";
import type { Category } from "@/shared/api/contract-models";
import { ButtonLink } from "@/shared/components/ActionButton";
import { DataTable } from "@/shared/components/DataTable";
import { PageHeading } from "@/shared/components/PageHeading";
import { EmptyState, LoadingState, ProblemState } from "@/shared/components/PageState";
import { useLanguage } from "@/shared/language/use-language";
import { readMissingLanguage } from "./admin-product-filter";
import { MissingNameField } from "./MissingNameField";

export function CategoryListPage() {
  const { texts } = useLanguage();
  const { data: categoryItems, error: categoryError, refetch: reloadCategories } = useCategoryList();

  const [searchParams, setSearchParams] = useSearchParams();
  const missingLanguage = readMissingLanguage(searchParams);

  const renderCategories = () => {
    if (categoryItems === undefined) {
      return categoryError ? (
        <ProblemState problem={categoryError} onRetry={() => void reloadCategories()} />
      ) : (
        <LoadingState />
      );
    }
    if (categoryItems.length === 0) return <EmptyState title={texts.adminCatalog.noCategories} />;
    const shownRows = buildCategoryTree(categoryItems)
      .flatMap(({ category: topCategory, childItems }) => [
        { categoryItem: topCategory, isChild: false },
        ...childItems.map((childCategory) => ({ categoryItem: childCategory, isChild: true })),
      ])
      .filter(
        ({ categoryItem }) =>
          missingLanguage === undefined || categoryItem.name[missingLanguage] === undefined,
      );
    if (shownRows.length === 0) return <EmptyState title={texts.adminCatalog.noNameMissing} />;
    return (
      <DataTable
        caption={texts.adminCatalog.categoriesTitle}
        columnTitles={[texts.adminCatalog.name, texts.adminCatalog.slug, texts.adminCatalog.position]}
      >
        {shownRows.map(({ categoryItem, isChild }) => (
          <CategoryRow key={categoryItem.id} categoryItem={categoryItem} isChild={isChild} />
        ))}
      </DataTable>
    );
  };

  return (
    <>
      <PageHeading title={texts.adminCatalog.categoriesTitle}>
        <ButtonLink to="/categories/new">{texts.adminCatalog.newCategory}</ButtonLink>
      </PageHeading>
      <div className="mb-6">
        <MissingNameField
          missingLanguage={missingLanguage}
          onLanguageChange={(newLanguage) =>
            setSearchParams(newLanguage === undefined ? {} : { missing: newLanguage })
          }
        />
      </div>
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
          to={`/categories/${categoryItem.id}`}
        >
          {translate(categoryItem.name)}
        </Link>
      </td>
      <td>{categoryItem.slug}</td>
      <td>{categoryItem.position}</td>
    </tr>
  );
}
