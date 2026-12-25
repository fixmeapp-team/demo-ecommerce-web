import { useState } from "react";
import { Link, useParams } from "react-router";
import { ChangesLink } from "@/features/admin-change/ChangesLink";
import { useAdminSession } from "@/features/admin-session/admin-session-api";
import { describeProblem, hasProblemCode } from "@/shared/api/api-problem";
import type { AdminUser, SetupCode } from "@/shared/api/contract-models";
import { NotFoundMessage } from "@/shared/components/NotFoundMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { LoadingState, ProblemState } from "@/shared/components/PageState";
import { showToast } from "@/shared/components/toast-store";
import { formatPhoneNumber } from "@/shared/form/phone-number";
import { formatDateTime, formatNumber, formatPersonName } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { needsSetupCode, useAdminUser, useAdminUserActions } from "./admin-user-api";
import { BlockSection } from "./BlockSection";
import { RoleForm } from "./RoleForm";
import { SetupCodeSection } from "./SetupCodeSection";
import { UserStatusBadge } from "./UserStatusBadge";

export function AdminUserPage() {
  const { userId = "" } = useParams();
  const { data: shownUser, error: userError, refetch: reloadUser } = useAdminUser(userId);
  if (hasProblemCode(userError, "not_found")) return <NotFoundMessage />;
  if (shownUser !== undefined) return <AdminUserDetails key={userId} shownUser={shownUser} />;
  return userError ? (
    <ProblemState problem={userError} onRetry={() => void reloadUser()} />
  ) : (
    <LoadingState />
  );
}

type AdminUserDetailsProps = { shownUser: AdminUser };

function AdminUserDetails({ shownUser }: AdminUserDetailsProps) {
  const { texts, languageCode } = useLanguage();
  const { adminSession } = useAdminSession();
  const { createSetupCode } = useAdminUserActions(shownUser.id);
  const [setupCode, setSetupCode] = useState<SetupCode | null>(null);
  const createCode = async () => {
    // Whatever happens, the last code is no longer sure to work.
    setSetupCode(null);
    setSetupCode(await createSetupCode());
  };
  // The role is given already, and its dialog is gone: the button of the section is still there.
  const welcomeAdmin = () =>
    createCode().catch((thrownError: unknown) =>
      showToast(describeProblem(thrownError, texts), { isProblem: true }),
    );
  const isOwnAccount = adminSession?.user.id === shownUser.id;
  const { username, email, phone, order_count: orderCount } = shownUser;
  const detailItems = [
    [texts.adminUser.email, email],
    [texts.adminUser.username, username ?? texts.adminUser.notGiven],
    [texts.adminUser.phone, phone === null ? texts.adminUser.notGiven : formatPhoneNumber(phone)],
    [texts.adminUser.signedUp, formatDateTime(shownUser.created_at, languageCode)],
  ];
  return (
    <>
      <PageHeading title={formatPersonName(shownUser, languageCode)}>
        <ChangesLink targetId={shownUser.id} />
        <UserStatusBadge isBlocked={shownUser.blocked_at !== null} />
      </PageHeading>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className="rounded-panel border border-line bg-surface p-4 wrap-anywhere sm:p-6">
          <h2 className="mb-3 text-xl font-semibold">{texts.adminUser.details}</h2>
          <dl className="flex flex-col gap-3">
            {detailItems.map(([detailLabel, detailText]) => (
              <div key={detailLabel}>
                <dt className="text-sm text-ink-soft">{detailLabel}</dt>
                <dd>{detailText}</dd>
              </div>
            ))}
          </dl>
          {orderCount === 0 ? (
            <p className="mt-4">{texts.adminUser.noOrders}</p>
          ) : (
            <Link
              className="mt-4 inline-block text-brand underline underline-offset-4"
              to={`/orders?customer=${shownUser.id}`}
            >
              {texts.adminUser.showOrders(orderCount, formatNumber(orderCount, languageCode))}
            </Link>
          )}
        </section>
        <div className="flex flex-col gap-6">
          <BlockSection isOwnAccount={isOwnAccount} shownUser={shownUser} />
          {needsSetupCode(shownUser) && (
            <SetupCodeSection createCode={createCode} setupCode={setupCode} shownUser={shownUser} />
          )}
          <RoleForm
            key={shownUser.roles.join()}
            isOwnAccount={isOwnAccount}
            shownUser={shownUser}
            onNewAdmin={welcomeAdmin}
          />
        </div>
      </div>
    </>
  );
}
