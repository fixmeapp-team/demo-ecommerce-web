import { useForm, type UseFormRegister } from "react-hook-form";
import { Link, Navigate, useSearchParams } from "react-router";
import { ActionButton } from "@/shared/components/ActionButton";
import { TextField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { showFormProblem } from "@/shared/form/show-form-problem";
import { useLanguage } from "@/shared/language/use-language";
import { useCurrentUser, useSignUp } from "./account-api";
import { makePersonBody, makePersonValues, PERSON_FIELDS, type PersonValues } from "./account-form";
import { checkEmail, checkPassword, MAX_FIELD_LENGTH } from "./account-rules";
import { PersonFields } from "./PersonFields";
import { makeSignInPath, readReturnPath } from "./return-path";

type SignUpValues = PersonValues & { email: string; password: string };

export function SignUpPage() {
  const { texts } = useLanguage();
  const [searchParams] = useSearchParams();
  const { isSignedIn } = useCurrentUser();
  const signUp = useSignUp();
  const { register, handleSubmit, setError, formState } = useForm<SignUpValues>({
    defaultValues: { ...makePersonValues(), email: "", password: "" },
  });
  const returnPath = readReturnPath(searchParams);

  if (isSignedIn) return <Navigate replace to={returnPath} />;

  const sendForm = handleSubmit(async ({ email, password, ...personValues }) => {
    try {
      await signUp.mutateAsync({ ...makePersonBody(personValues), email: email.trim(), password });
    } catch (thrownError) {
      showFormProblem(thrownError, { setError, fieldNames: [...PERSON_FIELDS, "email", "password"], texts });
    }
  });

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeading title={texts.account.signUp} />
      <form className="flex flex-col gap-4" noValidate onSubmit={sendForm}>
        {formState.errors.root?.formProblem && (
          <NoticeMessage tone="danger">{formState.errors.root.formProblem.message}</NoticeMessage>
        )}
        <PersonFields
          fieldErrors={formState.errors}
          register={register as unknown as UseFormRegister<PersonValues>}
        />
        <TextField
          autoComplete="email"
          error={formState.errors.email?.message}
          label={texts.account.email}
          type="email"
          {...register("email", {
            maxLength: { value: MAX_FIELD_LENGTH, message: texts.form.tooLong(MAX_FIELD_LENGTH) },
            validate: (emailText) => checkEmail(emailText, texts),
          })}
        />
        <TextField
          autoComplete="new-password"
          error={formState.errors.password?.message}
          hint={texts.account.passwordHint}
          label={texts.account.password}
          type="password"
          {...register("password", { validate: (password) => checkPassword(password, texts) })}
        />
        <ActionButton className="self-start" isBusy={formState.isSubmitting} type="submit">
          {texts.account.signUp}
        </ActionButton>
      </form>
      <p className="mt-6">
        {texts.account.haveAccount}{" "}
        <Link className="text-brand underline underline-offset-4" to={makeSignInPath(returnPath)}>
          {texts.account.signIn}
        </Link>
      </p>
    </div>
  );
}
