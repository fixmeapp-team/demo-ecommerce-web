import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import type { Role } from "@/shared/api/contract-models";
import { ButtonLink } from "@/shared/components/ActionButton";
import { PageHeading } from "@/shared/components/PageHeading";
import { LoadingState, ProblemState } from "@/shared/components/PageState";
import { useLanguage } from "@/shared/language/use-language";
import { useCurrentUser } from "./account-api";
import { makeSignInPath } from "./return-path";

type RequireSignInProps = { requiredRole?: Role; children?: ReactNode };

/**
 * Shows its pages only to users who are signed in, and have the role. This only
 * hides pages: the API is what protects the data.
 */
export function RequireSignIn({ requiredRole, children = <Outlet /> }: RequireSignInProps) {
  const { texts } = useLanguage();
  const { pathname: pagePath, search: pageQuery } = useLocation();
  const { isSignedIn, currentUser, userError, reloadUser } = useCurrentUser();

  if (!isSignedIn) return <Navigate replace to={makeSignInPath(pagePath + pageQuery)} />;
  if (currentUser === undefined) {
    return userError ? <ProblemState problem={userError} onRetry={reloadUser} /> : <LoadingState />;
  }
  if (requiredRole !== undefined && !currentUser.roles.includes(requiredRole)) {
    return (
      <>
        <PageHeading title={texts.account.noAccessTitle} />
        <p className="mb-4">{texts.account.noAccessText}</p>
        <ButtonLink to="/">{texts.common.backHome}</ButtonLink>
      </>
    );
  }
  return children;
}
