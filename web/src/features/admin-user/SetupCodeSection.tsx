import { useState } from "react";
import type { AdminUser, SetupCode } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { formatDateTime, formatPersonName } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { UserActionDialog } from "./UserActionDialog";

type SetupCodeSectionProps = {
  shownUser: AdminUser;
  /** Only right after it was made. */
  setupCode: SetupCode | null;
  createCode: () => Promise<void>;
};

const showElement = (codeElement: HTMLElement | null) => codeElement?.focus();

/** For an admin without an authenticator app: the code that the first sign-in asks for. */
export function SetupCodeSection({ shownUser, setupCode, createCode }: SetupCodeSectionProps) {
  const { texts, languageCode } = useLanguage();
  const [isAsking, setIsAsking] = useState(false);
  return (
    <section className="rounded-panel border border-line bg-surface p-4 sm:p-6">
      <h2 className="mb-2 text-xl font-semibold">{texts.adminUser.setupCodeTitle}</h2>
      {setupCode === null ? (
        <p>{texts.adminUser.setupCodeNeeded}</p>
      ) : (
        <div
          key={setupCode.setup_code}
          ref={showElement}
          aria-label={texts.adminUser.setupCodeTitle}
          className="flex flex-col gap-2"
          role="group"
          tabIndex={-1}
        >
          <code className="text-lg font-semibold wrap-anywhere">{setupCode.setup_code}</code>
          <p>{texts.adminUser.setupCodeOnce}</p>
          <p>{texts.adminUser.setupCodeEnds(formatDateTime(setupCode.expires_at, languageCode))}</p>
        </div>
      )}
      <ActionButton className="mt-4" look="secondary" onClick={() => setIsAsking(true)}>
        {setupCode === null ? texts.adminUser.makeSetupCode : texts.adminUser.makeNewSetupCode}
      </ActionButton>
      {isAsking && (
        <UserActionDialog
          confirmLabel={texts.adminUser.makeSetupCode}
          doneText={texts.adminUser.setupCodeDone}
          sendAction={createCode}
          title={texts.adminUser.setupCodeQuestion(formatPersonName(shownUser, languageCode))}
          onClose={() => setIsAsking(false)}
        >
          <p>{texts.adminUser.setupCodeReplaces}</p>
        </UserActionDialog>
      )}
    </section>
  );
}
