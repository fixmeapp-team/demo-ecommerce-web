import { useForm } from "react-hook-form";
import { Link, Navigate, useSearchParams } from "react-router";
import { hasProblemCode } from "@/shared/api/api-problem";
import { ActionButton } from "@/shared/components/ActionButton";
import { TextField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { checkRequired } from "@/shared/form/form-rules";
import { showFormProblem } from "@/shared/form/show-form-problem";
import { useLanguage } from "@/shared/language/use-language";
import { useCurrentUser, useSignIn } from "./account-api";
import { makeSignInPath, readReturnPath } from "./return-path";

type SignInValues = { login: string; password: string };

export function SignInPage() {
  const { texts } = useLanguage();
  const [searchParams] = useSearchParams();
  const { isSignedIn } = useCurrentUser();
  const signIn = useSignIn();
  const { register, handleSubmit, setError, resetField, setFocus, formState } = useForm<SignInValues>({
    defaultValues: { login: "", password: "" },
  });
  const returnPath = readReturnPath(searchParams);

  // Also what happens right after signing in.
  if (isSignedIn) return <Navigate replace to={returnPath} />;

  const sendForm = handleSubmit(async ({ login: loginText, password }) => {
    try {
      await signIn.mutateAsync({ login: loginText.trim(), password });
    } catch (thrownError) {
      showFormProblem(thrownError, { setError, fieldNames: ["login", "password"], texts });
      if (hasProblemCode(thrownError, "invalid_credentials")) {
        resetField("password");
        setFocus("password");
      }
    }
  });

  return (
    <div className="mx-auto max-w-md">
      <PageHeading title={texts.account.signIn} />
      <form className="flex flex-col gap-4" noValidate onSubmit={sendForm}>
        {formState.errors.root?.formProblem && (
          <NoticeMessage tone="danger">{formState.errors.root.formProblem.message}</NoticeMessage>
        )}
        <TextField
          autoCapitalize="none"
          autoComplete="username"
          error={formState.errors.login?.message}
          label={texts.account.loginName}
          {...register("login", { validate: (loginText) => checkRequired(loginText, texts) })}
        />
        <TextField
          autoComplete="current-password"
          error={formState.errors.password?.message}
          label={texts.account.password}
          type="password"
          {...register("password", { required: texts.form.required })}
        />
        <ActionButton isBusy={formState.isSubmitting} type="submit">
          {texts.account.signIn}
        </ActionButton>
      </form>
      <p className="mt-6">
        {texts.account.noAccountYet}{" "}
        <Link className="text-brand underline underline-offset-4" to={makeSignInPath(returnPath, "/sign-up")}>
          {texts.account.signUp}
        </Link>
      </p>
    </div>
  );
}
