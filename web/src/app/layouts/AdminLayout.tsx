import { useState } from "react";
import { NavLink, Outlet } from "react-router";
import { ADMIN_SECTIONS } from "@/features/admin/admin-sections";
import { AdminSignIn } from "@/features/admin-session/AdminSignIn";
import {
  useAdminSession,
  useSessionActions,
  useSessionWatch,
} from "@/features/admin-session/admin-session-api";
import { SessionWarning } from "@/features/admin-session/SessionWarning";
import { SignInAgain } from "@/features/admin-session/SignInAgain";
import { describeProblem, hasProblemCode } from "@/shared/api/api-problem";
import type { User } from "@/shared/api/contract-models";
import { EmptyState, LoadingState, ProblemState } from "@/shared/components/PageState";
import { joinClasses } from "@/shared/components/join-classes";
import { LanguageSwitch } from "@/shared/components/LanguageSwitch";
import { showToast } from "@/shared/components/toast-store";
import { useLanguage } from "@/shared/language/use-language";
import { readShopAddress } from "@/shared/settings/app-settings";
import { PageFrame } from "./PageFrame";

const HEADER_LINK = "text-white underline underline-offset-4";

/** Asks for a session, then shows the pages. The API is what protects the data. */
export function AdminLayout() {
  const { texts } = useLanguage();
  const { adminSession, sessionError, reloadSession } = useAdminSession();
  const { endSession } = useSessionActions();
  // Whose pages are open. They stay when the session ends by itself, and go when the admin signs out.
  const [openUser, setOpenUser] = useState<User | null>(null);
  useSessionWatch();

  const isOpen = adminSession?.next_step === null;
  if (isOpen && adminSession.user.id !== openUser?.id) setOpenUser(adminSession.user);

  const signOut = async () => {
    try {
      await endSession();
      setOpenUser(null);
    } catch (thrownError) {
      showToast(describeProblem(thrownError, texts), { isProblem: true });
    }
  };

  const showContent = () => {
    if (openUser !== null) {
      return (
        <>
          {/* Another admin starts with new pages. */}
          <Outlet key={openUser.id} />
          {isOpen ? <SessionWarning /> : <SignInAgain adminSession={adminSession ?? null} />}
        </>
      );
    }
    if (adminSession !== undefined) return <AdminSignIn adminSession={adminSession} />;
    // From a network that may not use the admin area, not even the sign-in exists.
    if (hasProblemCode(sessionError, "not_found"))
      return <EmptyState title={texts.adminSession.notReachable} />;
    return sessionError ? <ProblemState problem={sessionError} onRetry={reloadSession} /> : <LoadingState />;
  };

  const shopAddress = readShopAddress(import.meta.env);
  const pageHeader = (
    <header className="bg-brand-strong text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <span className="text-xl font-bold">
          {texts.shopName} · {texts.admin.areaName}
        </span>
        {openUser && (
          <nav aria-label={texts.admin.areaName} className="flex flex-wrap gap-1">
            {ADMIN_SECTIONS.map(({ sectionPath, getLabel }) => (
              <NavLink
                key={sectionPath}
                className={({ isActive }) =>
                  joinClasses(
                    "rounded-control px-3 py-2 hover:bg-brand",
                    isActive && "bg-brand font-semibold",
                  )
                }
                end={sectionPath === "/"}
                to={sectionPath}
              >
                {getLabel(texts)}
              </NavLink>
            ))}
          </nav>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-4 text-ink">
          {shopAddress && (
            <a className={HEADER_LINK} href={shopAddress}>
              {texts.admin.openShop}
            </a>
          )}
          {openUser && (
            <button className={HEADER_LINK} type="button" onClick={() => void signOut()}>
              {texts.account.signOut}
            </button>
          )}
          <LanguageSwitch />
        </div>
      </div>
    </header>
  );
  return <PageFrame header={pageHeader}>{showContent()}</PageFrame>;
}
