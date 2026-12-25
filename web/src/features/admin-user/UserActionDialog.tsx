import { useState, type ReactNode } from "react";
import { confirmPassword } from "@/features/admin-session/admin-session-api";
import { ApiProblem, describeProblem, hasProblemCode } from "@/shared/api/api-problem";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { TextField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { showToast } from "@/shared/components/toast-store";
import { useLanguage } from "@/shared/language/use-language";

type UserActionDialogProps = {
  title: string;
  confirmLabel: string;
  doneText: string;
  isDangerous?: boolean;
  /** What will happen, and fields that the action needs. */
  children: ReactNode;
  /** Returns false when a field is wrong. Nothing is sent then. */
  checkFields?: () => boolean;
  sendAction: () => Promise<unknown>;
  onClose: () => void;
};

const focusElement = (inputElement: HTMLInputElement | null) => inputElement?.focus();

/**
 * Asks before a user is changed. When the API wants the admin's password again,
 * it is asked for here, and then the same action goes on.
 */
export function UserActionDialog(dialogProps: UserActionDialogProps) {
  const {
    title,
    confirmLabel,
    doneText,
    isDangerous = false,
    children,
    checkFields,
    sendAction,
    onClose,
  } = dialogProps;
  const { texts } = useLanguage();
  const [isBusy, setIsBusy] = useState(false);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [typedPassword, setTypedPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string>();
  const [problemText, setProblemText] = useState<string>();

  const showProblem = (thrownError: unknown) => {
    if (hasProblemCode(thrownError, "password_confirmation_required")) {
      setNeedsPassword(true);
      return;
    }
    if (hasProblemCode(thrownError, "invalid_state")) {
      showToast(texts.adminUser.changedMeanwhile, { isProblem: true });
      onClose();
      return;
    }
    const fieldErrors = thrownError instanceof ApiProblem ? thrownError.fieldErrors : [];
    const passwordProblem = fieldErrors.find((fieldError) => fieldError.field === "password");
    if (passwordProblem) setPasswordError(passwordProblem.message);
    else setProblemText(describeProblem(thrownError, texts));
  };

  const runAction = async () => {
    if (isBusy || checkFields?.() === false) return;
    const isPasswordMissing = needsPassword && typedPassword === "";
    setPasswordError(isPasswordMissing ? texts.form.required : undefined);
    setProblemText(undefined);
    if (isPasswordMissing) return;
    setIsBusy(true);
    try {
      if (needsPassword) {
        await confirmPassword(typedPassword);
        setNeedsPassword(false);
      }
      await sendAction();
      showToast(doneText);
      onClose();
    } catch (thrownError) {
      showProblem(thrownError);
    }
    setTypedPassword("");
    setIsBusy(false);
  };

  return (
    <ConfirmDialog
      confirmLabel={confirmLabel}
      isBusy={isBusy}
      isDangerous={isDangerous}
      title={title}
      onClose={onClose}
      onConfirm={() => void runAction()}
    >
      {children}
      {needsPassword && (
        <form
          className="mt-4 text-ink"
          noValidate
          onSubmit={(submitEvent) => {
            submitEvent.preventDefault();
            void runAction();
          }}
        >
          <TextField
            ref={focusElement}
            autoComplete="current-password"
            error={passwordError}
            hint={texts.adminUser.passwordHint}
            label={texts.adminUser.ownPassword}
            type="password"
            value={typedPassword}
            onChange={(changeEvent) => setTypedPassword(changeEvent.target.value)}
          />
        </form>
      )}
      {problemText && (
        <NoticeMessage className="mt-3" tone="danger">
          {problemText}
        </NoticeMessage>
      )}
    </ConfirmDialog>
  );
}
