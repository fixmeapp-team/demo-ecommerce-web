import { useState } from "react";
import { SignInForm } from "@/features/account/SignInForm";
import { describeProblem } from "@/shared/api/api-problem";
import type { AdminSession } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { PageHeading } from "@/shared/components/PageHeading";
import { showToast } from "@/shared/components/toast-store";
import { useLanguage } from "@/shared/language/use-language";
import { useSessionActions } from "./admin-session-api";
import { CodeForm } from "./CodeForm";
import { SetupStep } from "./SetupStep";

type AdminSignInProps = {
  /** `null` before the password. */
  adminSession: AdminSession | null;
  introText?: string;
};

/**
 * Signing in, step by step: the password, then the code of the authenticator app
 * or its setup. It is shown in the place of the page that was asked for, so there
 * is no address to return to that somebody else could have written.
 */
export function AdminSignIn({ adminSession, introText }: AdminSignInProps) {
  const { texts } = useLanguage();
  const { enterPassword, showSession, endSession } = useSessionActions();
  const nextStep = adminSession?.next_step;

  const startOver = async () => {
    try {
      await endSession();
    } catch (thrownError) {
      showToast(describeProblem(thrownError, texts), { isProblem: true });
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <PageHeading
        title={
          nextStep === "two_factor_setup" ? texts.adminSession.setupTitle : texts.adminSession.signInTitle
        }
      />
      {introText && <p className="mb-4">{introText}</p>}
      {adminSession === null && <SignInForm sendCredentials={enterPassword} />}
      {nextStep === "two_factor_setup" && <SetupStep onDone={showSession} />}
      {nextStep === "two_factor_code" && <CodeStep />}
      {adminSession !== null && (
        <ActionButton className="mt-6 -ml-4" look="plain" onClick={() => void startOver()}>
          {texts.adminSession.otherAccount}
        </ActionButton>
      )}
    </div>
  );
}

function CodeStep() {
  const { texts } = useLanguage();
  const { enterCode, enterRecoveryCode } = useSessionActions();
  const [hasNoApp, setHasNoApp] = useState(false);
  const otherCodeButton = (
    <ActionButton className="-ml-4 self-start" look="plain" onClick={() => setHasNoApp(!hasNoApp)}>
      {hasNoApp ? texts.adminSession.useApp : texts.adminSession.useRecoveryCode}
    </ActionButton>
  );
  const sendRecoveryCode = async (recoveryCode: string) => {
    const { recovery_codes_left: codesLeft } = await enterRecoveryCode(recoveryCode);
    showToast(texts.adminSession.codesLeft(codesLeft), { isProblem: codesLeft < 3 });
  };
  return hasNoApp ? (
    <CodeForm
      key="recovery"
      fieldName="recovery_code"
      sendCode={sendRecoveryCode}
      submitLabel={texts.account.signIn}
    >
      {otherCodeButton}
    </CodeForm>
  ) : (
    <CodeForm key="app" fieldName="code" sendCode={enterCode} submitLabel={texts.account.signIn}>
      {otherCodeButton}
    </CodeForm>
  );
}
