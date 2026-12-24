import { useLayoutEffect, useRef } from "react";
import { LanguageSwitch } from "@/shared/components/LanguageSwitch";
import type { AdminSession } from "@/shared/api/contract-models";
import { useLanguage } from "@/shared/language/use-language";
import { AdminSignIn } from "./AdminSignIn";

type SignInAgainProps = { adminSession: AdminSession | null };

/**
 * Covers the page when the session has ended. The page stays behind it, with
 * everything that was typed. A modal dialog, so that it is also above a dialog of the page.
 */
export function SignInAgain({ adminSession }: SignInAgainProps) {
  const { texts } = useLanguage();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialogElement = dialogRef.current;
    dialogElement?.showModal();
    return () => dialogElement?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label={texts.adminSession.signInTitle}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-paper px-4 py-10 text-ink"
      onCancel={(cancelEvent) => cancelEvent.preventDefault()}
      // Browsers let a second Escape through.
      onClose={() => dialogRef.current?.isConnected && dialogRef.current.showModal()}
    >
      <div className="mb-6 flex justify-end">
        <LanguageSwitch />
      </div>
      <AdminSignIn adminSession={adminSession} introText={texts.adminSession.sessionEnded} />
    </dialog>
  );
}
