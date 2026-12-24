import type { Category } from "@/shared/api/contract-models";

export type CategoryBranch = { category: Category; childItems: Category[] };

function compareCategories(firstCategory: Category, secondCategory: Category): number {
  return firstCategory.position - secondCategory.position;
}

/** The top categories with their children, both in the order that admins chose. */
export function buildCategoryTree(categoryItems: Category[]): CategoryBranch[] {
  const orderedItems = categoryItems.toSorted(compareCategories);
  return orderedItems
    .filter((topCategory) => topCategory.parent_id === null)
    .map((topCategory) => ({
      category: topCategory,
      childItems: orderedItems.filter((childCategory) => childCategory.parent_id === topCategory.id),
    }));
}

/** The API does not count products of child categories for the parent, so a parent asks for all of them. */
export function listCategoryIds(shownCategory: Category, categoryItems: Category[]): string[] {
  const childIds = categoryItems
    .filter((otherCategory) => otherCategory.parent_id === shownCategory.id)
    .map((childCategory) => childCategory.id);
  return [shownCategory.id, ...childIds];
}
