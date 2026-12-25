import { useState } from "react";
import type { AdminSession } from "@/shared/api/contract-models";
import { hasProblemCode } from "@/shared/api/api-problem";
import { ActionButton } from "@/shared/components/ActionButton";
import { CheckboxField } from "@/shared/components/FormField";
import { useLanguage } from "@/shared/language/use-language";
import { useSessionActions } from "./admin-session-api";
import { CodeForm } from "./CodeForm";
import { QrCode } from "./QrCode";

type SetupStepProps = { onDone: (adminSession: AdminSession) => void };

/** The first sign-in of an admin: asks for the setup code, connects an authenticator app, then shows the recovery codes once. */
export function SetupStep({ onDone }: SetupStepProps) {
  const { texts } = useLanguage();
  const { startSetup, confirmSetup } = useSessionActions();
  const [appSecret, setAppSecret] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [setupResult, setSetupResult] = useState<{ session: AdminSession; recovery_codes: string[] } | null>(
    null,
  );

  if (setupResult !== null) {
    return (
      <RecoveryCodes
        recoveryCodes={setupResult.recovery_codes}
        onContinue={() => onDone(setupResult.session)}
      />
    );
  }

  if (appSecret === null) {
    return (
      <div key="start" className="flex flex-col gap-4">
        <p>{texts.adminSession.setupIntro}</p>
        <p>{texts.adminSession.setupApps}</p>
        <p>{texts.adminSession.setupCodeText}</p>
        <CodeForm
          fieldName="setup_code"
          sendCode={async (setupCode) => setAppSecret(await startSetup(setupCode))}
          submitLabel={texts.adminSession.showQrCode}
        />
      </div>
    );
  }

  const finishSetup = async (timeCode: string) => {
    try {
      setSetupResult(await confirmSetup(timeCode));
    } catch (thrownError) {
      // Another admin has made a new setup code meanwhile: this QR code is of no use any more.
      if (hasProblemCode(thrownError, "invalid_state")) setAppSecret(null);
      throw thrownError;
    }
  };

  return (
    <div key="finish" className="flex flex-col gap-4">
      <p>{texts.adminSession.scanQrCode}</p>
      <QrCode codeContent={appSecret.otpauth_uri} description={texts.adminSession.qrCodeLabel} />
      <p>
        {texts.adminSession.typeSecret}{" "}
        <code className="font-semibold wrap-anywhere">{appSecret.secret.match(/.{1,4}/g)?.join(" ")}</code>
      </p>
      <CodeForm fieldName="code" sendCode={finishSetup} submitLabel={texts.adminSession.finishSetup} />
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
