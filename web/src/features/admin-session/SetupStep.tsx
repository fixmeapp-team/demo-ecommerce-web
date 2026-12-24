import { useState } from "react";
import type { AdminSession } from "@/shared/api/contract-models";
import { describeProblem } from "@/shared/api/api-problem";
import { ActionButton } from "@/shared/components/ActionButton";
import { CheckboxField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { useLanguage } from "@/shared/language/use-language";
import { useSessionActions } from "./admin-session-api";
import { CodeForm } from "./CodeForm";
import { QrCode } from "./QrCode";

type SetupStepProps = { onDone: (adminSession: AdminSession) => void };

/** The first sign-in of an admin: connects an authenticator app, then shows the recovery codes once. */
export function SetupStep({ onDone }: SetupStepProps) {
  const { texts } = useLanguage();
  const { startSetup, confirmSetup } = useSessionActions();
  const [appSecret, setAppSecret] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [setupResult, setSetupResult] = useState<{ session: AdminSession; recovery_codes: string[] } | null>(
    null,
  );
  const [startProblem, setStartProblem] = useState<unknown>(null);

  if (setupResult !== null) {
    return (
      <RecoveryCodes
        recoveryCodes={setupResult.recovery_codes}
        onContinue={() => onDone(setupResult.session)}
      />
    );
  }

  if (appSecret === null) {
    // A button, not at once: every start makes the QR code of the last one useless.
    const showSecret = async () => {
      setStartProblem(null);
      try {
        setAppSecret(await startSetup());
      } catch (thrownError) {
        setStartProblem(thrownError);
      }
    };
    return (
      <div className="flex flex-col items-start gap-4">
        <p>{texts.adminSession.setupIntro}</p>
        <p>{texts.adminSession.setupApps}</p>
        {startProblem !== null && (
          <NoticeMessage tone="danger">{describeProblem(startProblem, texts)}</NoticeMessage>
        )}
        <ActionButton onClick={() => void showSecret()}>{texts.adminSession.showQrCode}</ActionButton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p>{texts.adminSession.scanQrCode}</p>
      <QrCode codeContent={appSecret.otpauth_uri} description={texts.adminSession.qrCodeLabel} />
      <p>
        {texts.adminSession.typeSecret}{" "}
        <code className="font-semibold wrap-anywhere">{appSecret.secret.match(/.{1,4}/g)?.join(" ")}</code>
      </p>
      <CodeForm
        fieldName="code"
        sendCode={async (timeCode) => setSetupResult(await confirmSetup(timeCode))}
        submitLabel={texts.adminSession.finishSetup}
      />
    </div>
  );
}

type RecoveryCodesProps = { recoveryCodes: string[]; onContinue: () => void };

function RecoveryCodes({ recoveryCodes, onContinue }: RecoveryCodesProps) {
  const { texts } = useLanguage();
  const [isSaved, setIsSaved] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">{texts.adminSession.codesTitle}</h2>
      <p>{texts.adminSession.codesText}</p>
      <ul className="grid gap-x-6 gap-y-2 rounded-panel border border-line bg-surface p-4 font-mono sm:grid-cols-2">
        {recoveryCodes.map((recoveryCode) => (
          <li key={recoveryCode}>{recoveryCode}</li>
        ))}
      </ul>
      <CheckboxField
        checked={isSaved}
        label={texts.adminSession.codesSaved}
        onChange={(changeEvent) => setIsSaved(changeEvent.target.checked)}
      />
      <ActionButton disabled={!isSaved} onClick={onContinue}>
        {texts.adminSession.openAdmin}
      </ActionButton>
    </div>
  );
}
