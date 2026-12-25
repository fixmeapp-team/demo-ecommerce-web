import { useForm } from "react-hook-form";
import { hasProblemCode } from "@/shared/api/api-problem";
import { ActionButton } from "@/shared/components/ActionButton";
import { TextField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { checkRequired } from "@/shared/form/form-rules";
import { showFormProblem } from "@/shared/form/show-form-problem";
import { useLanguage } from "@/shared/language/use-language";

export type SignInValues = { login: string; password: string };

type SignInFormProps = { sendCredentials: (credentials: SignInValues) => Promise<unknown> };

/** Email or username, and password. The shop and the admin app sign in at different addresses. */
export function SignInForm({ sendCredentials }: SignInFormProps) {
  const { texts } = useLanguage();
  const { register, handleSubmit, setError, resetField, setFocus, formState } = useForm<SignInValues>({
    defaultValues: { login: "", password: "" },
  });

  const sendForm = handleSubmit(async ({ login: loginText, password }) => {
    try {
      await sendCredentials({ login: loginText.trim(), password });
    } catch (thrownError) {
      showFormProblem(thrownError, { setError, fieldNames: ["login", "password"], texts });
      if (hasProblemCode(thrownError, "invalid_credentials")) {
        resetField("password");
        setFocus("password");
      }
    }
  });

  return (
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
  );
}
