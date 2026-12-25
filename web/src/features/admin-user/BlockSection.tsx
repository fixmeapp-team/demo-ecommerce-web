import { useState } from "react";
import type { AdminUser } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { TextAreaField } from "@/shared/components/FormField";
import { formatDateTime, formatPersonName } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { useAdminUserActions } from "./admin-user-api";
import { UserActionDialog } from "./UserActionDialog";

const MAX_REASON_LENGTH = 500;

type BlockSectionProps = { shownUser: AdminUser; isOwnAccount: boolean };

/** Whether the user can sign in, and the button to change that. */
export function BlockSection({ shownUser, isOwnAccount }: BlockSectionProps) {
  const { texts, languageCode } = useLanguage();
  const [isAsking, setIsAsking] = useState(false);
  const { blocked_at: blockedAt, blocked_reason: blockedReason } = shownUser;
  const isBlocked = blockedAt !== null;
  const closeDialog = () => setIsAsking(false);
  const ShownDialog = isBlocked ? UnblockDialog : BlockDialog;
  return (
    <section className="rounded-panel border border-line bg-surface p-4 wrap-anywhere sm:p-6">
      <h2 className="mb-2 text-xl font-semibold">{texts.adminUser.accessTitle}</h2>
      {isBlocked ? (
        <>
          <p>{texts.adminUser.blockedSince(formatDateTime(blockedAt, languageCode))}</p>
          <p className="whitespace-pre-line">{texts.adminUser.blockedBecause(blockedReason ?? "")}</p>
        </>
      ) : (
        <p>{isOwnAccount ? texts.adminUser.ownBlock : texts.adminUser.canSignIn}</p>
      )}
      {!isOwnAccount && (
        <ActionButton className="mt-4" look="secondary" onClick={() => setIsAsking(true)}>
          {isBlocked ? texts.adminUser.unblockLabel : texts.adminUser.blockLabel}
        </ActionButton>
      )}
      {isAsking && <ShownDialog shownUser={shownUser} onClose={closeDialog} />}
    </section>
  );
}

type UserDialogProps = { shownUser: AdminUser; onClose: () => void };

function BlockDialog({ shownUser, onClose }: UserDialogProps) {
  const { texts, languageCode } = useLanguage();
  const { blockUser } = useAdminUserActions(shownUser.id);
  const [typedReason, setTypedReason] = useState("");
  const [reasonError, setReasonError] = useState<string>();
  return (
    <UserActionDialog
      checkFields={() => {
        const isMissing = typedReason.trim() === "";
        setReasonError(isMissing ? texts.form.required : undefined);
        return !isMissing;
      }}
      confirmLabel={texts.adminUser.blockLabel}
      doneText={texts.adminUser.blockDone}
      isDangerous
      sendAction={() => blockUser(typedReason.trim())}
      title={texts.adminUser.blockQuestion(formatPersonName(shownUser, languageCode))}
      onClose={onClose}
    >
      <p>{texts.adminUser.blockText}</p>
      <TextAreaField
        className="mt-4 text-ink"
        error={reasonError}
        hint={texts.adminUser.reasonHint}
        label={texts.adminUser.reason}
        maxLength={MAX_REASON_LENGTH}
        value={typedReason}
        onChange={(changeEvent) => setTypedReason(changeEvent.target.value)}
      />
    </UserActionDialog>
  );
}

function UnblockDialog({ shownUser, onClose }: UserDialogProps) {
  const { texts, languageCode } = useLanguage();
  const { unblockUser } = useAdminUserActions(shownUser.id);
  return (
    <UserActionDialog
      confirmLabel={texts.adminUser.unblockLabel}
      doneText={texts.adminUser.unblockDone}
      sendAction={unblockUser}
      title={texts.adminUser.unblockQuestion(formatPersonName(shownUser, languageCode))}
      onClose={onClose}
    >
      <p>{texts.adminUser.unblockText}</p>
    </UserActionDialog>
  );
}
