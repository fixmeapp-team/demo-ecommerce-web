import { useState } from "react";
import type { AdminUser, Role } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { CheckboxField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { formatPersonName } from "@/shared/format/format-value";
import type { InterfaceTexts } from "@/shared/language/text-en";
import { useLanguage } from "@/shared/language/use-language";
import { needsSetupCode, useAdminUserActions } from "./admin-user-api";
import { ROLE_NAMES } from "./admin-user-filter";
import { UserActionDialog } from "./UserActionDialog";

/** What the change means for the person. */
function describeRoleChange(oldRoles: Role[], newRoles: Role[], texts: InterfaceTexts): string {
  const wasAdmin = oldRoles.includes("admin");
  if (wasAdmin === newRoles.includes("admin")) return texts.adminUser.roleChangeText;
  return wasAdmin ? texts.adminUser.adminRemovedText : texts.adminUser.adminGivenText;
}

type RoleFormProps = {
  shownUser: AdminUser;
  isOwnAccount: boolean;
  /** Somebody without an authenticator app has become an admin. */
  onNewAdmin: () => Promise<void>;
};

/** Give it a `key` made of the roles, so that it follows a change by somebody else. */
export function RoleForm({ shownUser, isOwnAccount, onNewAdmin }: RoleFormProps) {
  const { texts, languageCode } = useLanguage();
  const { changeRoles } = useAdminUserActions(shownUser.id);
  const [chosenRoles, setChosenRoles] = useState<Role[]>(shownUser.roles);
  const [formError, setFormError] = useState<string>();
  const [isAsking, setIsAsking] = useState(false);
  const hasChange = ROLE_NAMES.some(
    (roleName) => chosenRoles.includes(roleName) !== shownUser.roles.includes(roleName),
  );
  const sendRoles = async () => {
    const changedUser = await changeRoles(chosenRoles);
    if (!shownUser.roles.includes("admin") && needsSetupCode(changedUser)) await onNewAdmin();
  };
  return (
    <section className="rounded-panel border border-line bg-surface p-4 sm:p-6">
      <h2 className="mb-3 text-xl font-semibold">{texts.adminUser.roles}</h2>
      <form
        className="flex flex-col items-start gap-3"
        noValidate
        onSubmit={(submitEvent) => {
          submitEvent.preventDefault();
          setFormError(chosenRoles.length === 0 ? texts.adminUser.roleMissing : undefined);
          setIsAsking(chosenRoles.length > 0);
        }}
      >
        {ROLE_NAMES.map((roleName) => (
          <CheckboxField
            key={roleName}
            checked={chosenRoles.includes(roleName)}
            disabled={isOwnAccount && roleName === "admin"}
            hint={texts.adminUser.roleHints[roleName]}
            label={texts.adminUser.roleNames[roleName]}
            onChange={({ target: { checked: isChosen } }) =>
              setChosenRoles(
                ROLE_NAMES.filter((offeredRole) =>
                  offeredRole === roleName ? isChosen : chosenRoles.includes(offeredRole),
                ),
              )
            }
          />
        ))}
        {isOwnAccount && <p className="text-ink-soft">{texts.adminUser.ownRole}</p>}
        {formError && <NoticeMessage tone="danger">{formError}</NoticeMessage>}
        <ActionButton disabled={!hasChange} look="secondary" type="submit">
          {texts.adminUser.changeRoles}
        </ActionButton>
      </form>
      {isAsking && (
        <UserActionDialog
          confirmLabel={texts.adminUser.changeRoles}
          doneText={texts.adminUser.rolesDone}
          sendAction={sendRoles}
          title={texts.adminUser.rolesQuestion(formatPersonName(shownUser, languageCode))}
          onClose={() => setIsAsking(false)}
        >
          <p>
            {texts.adminUser.newRoles(
              chosenRoles.map((roleName) => texts.adminUser.roleNames[roleName]).join(", "),
            )}
          </p>
          <p className="mt-2">{describeRoleChange(shownUser.roles, chosenRoles, texts)}</p>
        </UserActionDialog>
      )}
    </section>
  );
}
