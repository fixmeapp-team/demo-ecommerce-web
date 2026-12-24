import { Link } from "react-router";
import { PageHeading } from "@/shared/components/PageHeading";
import { useLanguage } from "@/shared/language/use-language";
import { ADMIN_SECTIONS } from "./admin-sections";

/** Leads to the other parts of the admin area. */
export function DashboardPage() {
  const { texts } = useLanguage();
  return (
    <>
      <PageHeading title={texts.admin.dashboardTitle} />
      <ul className="grid gap-4 sm:grid-cols-3">
        {ADMIN_SECTIONS.filter(({ sectionPath }) => sectionPath !== "/admin").map(
          ({ sectionPath, getLabel }) => (
            <li key={sectionPath}>
              <Link
                className="block rounded-panel border border-line bg-surface p-6 text-lg font-semibold text-brand hover:border-brand"
                to={sectionPath}
              >
                {getLabel(texts)}
              </Link>
            </li>
          ),
        )}
      </ul>
    </>
  );
}
