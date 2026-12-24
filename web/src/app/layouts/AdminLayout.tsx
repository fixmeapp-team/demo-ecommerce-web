import { Link, NavLink, Outlet } from "react-router";
import { useCurrentUser } from "@/features/account/account-api";
import { RequireSignIn } from "@/features/account/RequireSignIn";
import { ADMIN_SECTIONS } from "@/features/admin/admin-sections";
import { joinClasses } from "@/shared/components/join-classes";
import { LanguageSwitch } from "@/shared/components/LanguageSwitch";
import { useLanguage } from "@/shared/language/use-language";
import { PageFrame } from "./PageFrame";

export function AdminLayout() {
  const { texts } = useLanguage();
  const { currentUser } = useCurrentUser();
  const visibleSections = currentUser?.roles.includes("admin") ? ADMIN_SECTIONS : [];
  const pageHeader = (
    <header className="bg-brand-strong text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <span className="text-xl font-bold">
          {texts.shopName} · {texts.admin.areaName}
        </span>
        <nav aria-label={texts.admin.areaName} className="flex flex-wrap gap-1">
          {visibleSections.map(({ sectionPath, getLabel }) => (
            <NavLink
              key={sectionPath}
              className={({ isActive }) =>
                joinClasses("rounded-control px-3 py-2 hover:bg-brand", isActive && "bg-brand font-semibold")
              }
              end={sectionPath === "/admin"}
              to={sectionPath}
            >
              {getLabel(texts)}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-4 text-ink">
          <Link className="text-white underline underline-offset-4" to="/">
            {texts.admin.openShop}
          </Link>
          <LanguageSwitch />
        </div>
      </div>
    </header>
  );
  return (
    <PageFrame header={pageHeader}>
      <RequireSignIn requiredRole="admin">
        <Outlet />
      </RequireSignIn>
    </PageFrame>
  );
}
