import { Link, Navigate, useSearchParams } from "react-router";
import { PageHeading } from "@/shared/components/PageHeading";
import { useLanguage } from "@/shared/language/use-language";
import { useCurrentUser, useSignIn } from "./account-api";
import { SignInForm } from "./SignInForm";
import { makeSignInPath, readReturnPath } from "./return-path";

export function SignInPage() {
  const { texts } = useLanguage();
  const [searchParams] = useSearchParams();
  const { isSignedIn } = useCurrentUser();
  const signIn = useSignIn();
  const returnPath = readReturnPath(searchParams);

  // Also what happens right after signing in.
  if (isSignedIn) return <Navigate replace to={returnPath} />;

  return (
    <div className="mx-auto max-w-md">
      <PageHeading title={texts.account.signIn} />
      <SignInForm sendCredentials={signIn.mutateAsync} />
      <p className="mt-6">
        {texts.account.noAccountYet}{" "}
        <Link className="text-brand underline underline-offset-4" to={makeSignInPath(returnPath, "/sign-up")}>
          {texts.account.signUp}
        </Link>
      </p>
    </div>
  );
}
