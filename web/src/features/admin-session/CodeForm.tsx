import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { ActionButton } from "@/shared/components/ActionButton";
import { TextField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { ApiProblem } from "@/shared/api/api-problem";
import { showFormProblem } from "@/shared/form/show-form-problem";
import { useLanguage } from "@/shared/language/use-language";
import { useSessionActions } from "./admin-session-api";

type CodeFormProps = {
  /** The field in the contract. Codes from the app have six digits. */
  fieldName: keyof CodeValues;
  submitLabel: string;
  sendCode: (codeText: string) => Promise<unknown>;
  children?: ReactNode;
};

type CodeValues = { code: string; recovery_code: string; setup_code: string };

/** One code: from the authenticator app, a recovery code, or the setup code of a new admin. */
export function CodeForm({ fieldName, submitLabel, sendCode, children }: CodeFormProps) {
  const { texts } = useLanguage();
  const { extendSession } = useSessionActions();
  const isTimeCode = fieldName === "code";
  const { register, handleSubmit, setError, resetField, setFocus, formState } = useForm<CodeValues>({
    defaultValues: { code: "", recovery_code: "", setup_code: "" },
  });

  const sendForm = handleSubmit(async (codeValues) => {
    const codeText = codeValues[fieldName];
    try {
      await sendCode(isTimeCode ? codeText.replace(/\s/g, "") : codeText.trim());
    } catch (thrownError) {
      // Another tab has gone on with this session: show where it is now.
      if (thrownError instanceof ApiProblem && thrownError.statusCode === 409) {
        await extendSession();
        return;
      }
      if (isTimeCode) resetField(fieldName);
      showFormProblem(thrownError, { setError, fieldNames: [fieldName], texts });
      setFocus(fieldName);
    }
  });

  const checkCode = (codeText: string) => {
    if (codeText.trim() === "") return texts.form.required;
    return !isTimeCode || /^\d{6}$/.test(codeText.replace(/\s/g, "")) || texts.adminSession.sixDigits;
  };

  const fieldLabels = {
    code: texts.adminSession.timeCode,
    recovery_code: texts.adminSession.recoveryCode,
    setup_code: texts.adminSession.setupCode,
  };

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={sendForm}>
      {formState.errors.root?.formProblem && (
        <NoticeMessage tone="danger">{formState.errors.root.formProblem.message}</NoticeMessage>
      )}
      <TextField
        autoCapitalize="none"
        autoComplete={isTimeCode ? "one-time-code" : "off"}
        error={formState.errors[fieldName]?.message}
        inputMode={isTimeCode ? "numeric" : "text"}
        label={fieldLabels[fieldName]}
        spellCheck={false}
        {...register(fieldName, { validate: checkCode })}
      />
      <ActionButton isBusy={formState.isSubmitting} type="submit">
        {submitLabel}
      </ActionButton>
      {children}
    </form>
  );
}
