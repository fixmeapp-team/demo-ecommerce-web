import { Link } from "react-router";
import type { Category } from "@/shared/api/contract-models";
import { useLanguage } from "@/shared/language/use-language";

type CategoryLinksProps = { categoryItems: Category[] };

export function CategoryLinks({ categoryItems }: CategoryLinksProps) {
  const { translate } = useLanguage();
  if (categoryItems.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {categoryItems.map((categoryItem) => (
        <li key={categoryItem.id}>
          <Link
            className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 hover:bg-brand-soft"
            to={`/categories/${categoryItem.slug}`}
          >
            {translate(categoryItem.name)}
          </Link>
        </li>
      ))}
    </ul>
  );
}
