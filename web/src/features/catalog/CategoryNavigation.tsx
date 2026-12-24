import { NavLink } from "react-router";
import { joinClasses } from "@/shared/components/join-classes";
import { useLanguage } from "@/shared/language/use-language";
import { useCategoryList } from "./catalog-api";
import { buildCategoryTree } from "./category-tree";

/** The top categories, under the header. Without them the shop still works, so a failure is not shown. */
export function CategoryNavigation() {
  const { texts, translate } = useLanguage();
  const { data: categoryItems = [] } = useCategoryList();
  const navigationLinks = [
    { linkPath: "/products", linkLabel: texts.catalog.allProducts },
    ...buildCategoryTree(categoryItems).map(({ category }) => ({
      linkPath: `/categories/${category.slug}`,
      linkLabel: translate(category.name),
    })),
  ];
  return (
    <nav aria-label={texts.catalog.categoryNavigation} className="mx-auto max-w-6xl overflow-x-auto px-4">
      <ul className="flex gap-1 pb-1">
        {navigationLinks.map(({ linkPath, linkLabel }) => (
          <li key={linkPath}>
            <NavLink
              className={({ isActive }) =>
                joinClasses(
                  "block border-b-2 px-2 py-2 whitespace-nowrap hover:text-brand",
                  isActive ? "border-brand font-semibold text-brand" : "border-transparent",
                )
              }
              end
              to={linkPath}
            >
              {linkLabel}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
