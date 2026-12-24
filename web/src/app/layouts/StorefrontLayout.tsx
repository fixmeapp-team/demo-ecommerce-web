import { Link, Outlet } from "react-router";
import { LanguageSwitch } from "@/shared/components/LanguageSwitch";
import { useLanguage } from "@/shared/language/use-language";
import { PageFrame } from "./PageFrame";

export function StorefrontLayout() {
  const { texts } = useLanguage();
  const pageHeader = (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
        <Link className="text-xl font-bold text-brand" to="/">
          {texts.shopName}
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitch />
        </div>
      </div>
    </header>
  );
  const pageFooter = (
    <footer className="border-t border-line px-4 py-6 text-center text-sm text-ink-soft">
      {texts.page.footerText}
    </footer>
  );
  return (
    <PageFrame footer={pageFooter} header={pageHeader}>
      <Outlet />
    </PageFrame>
  );
}
