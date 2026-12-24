import { Link, useLocation } from "react-router";
import { ShopIcon } from "@/shared/components/ShopIcon";
import { useLanguage } from "@/shared/language/use-language";
import { useCurrentUser } from "./account-api";
import { makeSignInPath, readReturnPath } from "./return-path";

const LINK_CLASSES =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-control px-2 hover:bg-brand-soft";

/** In the header: to sign in, or to the profile and, for admins, the dashboard. */
export function AccountLinks() {
  const { texts } = useLanguage();
  const { pathname: pagePath, search: pageQuery } = useLocation();
  const { isSignedIn, currentUser } = useCurrentUser();
  if (!isSignedIn) {
    const isSignInPage = pagePath === "/sign-in" || pagePath === "/sign-up";
    const returnPath = isSignInPage ? readReturnPath(new URLSearchParams(pageQuery)) : pagePath + pageQuery;
    return (
      <Link aria-label={texts.account.signIn} className={LINK_CLASSES} to={makeSignInPath(returnPath)}>
        <ShopIcon iconName="person" />
        <span className="hidden sm:inline">{texts.account.signIn}</span>
      </Link>
    );
  }
  const accountLabel = [texts.account.profile, currentUser?.first_name].filter(Boolean).join(": ");
  return (
    <>
      {currentUser?.roles.includes("admin") && (
        <Link className={LINK_CLASSES} to="/admin">
          {texts.admin.areaName}
        </Link>
      )}
      <Link aria-label={accountLabel} className={LINK_CLASSES} to="/account">
        <ShopIcon iconName="person" />
        <span className="hidden max-w-32 truncate sm:inline">{currentUser?.first_name}</span>
      </Link>
    </>
  );
}
