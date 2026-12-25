import { Navigate, Outlet, useLocation } from "react-router";
import { LoadingState, ProblemState } from "@/shared/components/PageState";
import { useCurrentUser } from "./account-api";
import { makeSignInPath } from "./return-path";

/**
 * Shows its pages only to users who are signed in. This only hides pages: the
 * API is what protects the data.
 */
export function RequireSignIn() {
  const { pathname: pagePath, search: pageQuery } = useLocation();
  const { isSignedIn, currentUser, userError, reloadUser } = useCurrentUser();

  if (!isSignedIn) return <Navigate replace to={makeSignInPath(pagePath + pageQuery)} />;
  if (currentUser === undefined) {
    return userError ? <ProblemState problem={userError} onRetry={reloadUser} /> : <LoadingState />;
  }
  return <Outlet />;
}
