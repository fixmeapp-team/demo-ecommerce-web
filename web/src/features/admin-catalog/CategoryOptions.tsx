import { buildCategoryTree } from "@/features/catalog/category-tree";
import type { Category } from "@/shared/api/contract-models";
import { useLanguage } from "@/shared/language/use-language";

type CategoryOptionsProps = { categoryItems: Category[] };

/** The options of a select field: every category, children with the name of their parent. */
export function CategoryOptions({ categoryItems }: CategoryOptionsProps) {
  const { translate } = useLanguage();
  return buildCategoryTree(categoryItems).flatMap(({ category: topCategory, childItems }) => [
    <option key={topCategory.id} value={topCategory.id}>
      {translate(topCategory.name)}
    </option>,
    ...childItems.map((childCategory) => (
      <option key={childCategory.id} value={childCategory.id}>
        {translate(topCategory.name)} › {translate(childCategory.name)}
      </option>
    )),
  ]);
}
