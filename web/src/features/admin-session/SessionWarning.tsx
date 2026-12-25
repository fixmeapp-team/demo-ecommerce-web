import { useEffect, useState, useSyncExternalStore } from "react";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { useLanguage } from "@/shared/language/use-language";
import { useSessionActions } from "./admin-session-api";
import { readSessionEnd, WARNING_LEAD_MS, watchSessionClock } from "./session-clock";

/** Changes only when the end moves, so that React can compare it. */
const readEndText = () => JSON.stringify(readSessionEnd());

/** Warns two minutes before the session ends, and shows the sign-in when it has ended. */
export function SessionWarning() {
  const { texts } = useLanguage();
  const { extendSession, dropSession } = useSessionActions();
  const endText = useSyncExternalStore(watchSessionClock, readEndText);
  const [warnedEnd, setWarnedEnd] = useState<string | null>(null);
  const [isExtending, setIsExtending] = useState(false);

  useEffect(() => {
    const sessionEnd = readSessionEnd();
    if (sessionEnd === null) return;
    const remainingMs = sessionEnd.endMs - Date.now();
    const warningTimer = setTimeout(() => setWarnedEnd(endText), Math.max(0, remainingMs - WARNING_LEAD_MS));
    const endTimer = setTimeout(dropSession, Math.max(0, remainingMs));
    return () => {
      clearTimeout(warningTimer);
      clearTimeout(endTimer);
    };
    // dropSession is new on every render, but always does the same.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [endText]);

  // A request, here or in another tab, has moved the end since the warning.
  if (warnedEnd !== endText) return null;
  const canBeMoved = readSessionEnd()?.canBeMoved ?? false;
  const closeWarning = () => setWarnedEnd(null);
  const confirmWarning = async () => {
    if (!canBeMoved) return closeWarning();
    setIsExtending(true);
    await extendSession();
    setIsExtending(false);
  };
  return (
    <ConfirmDialog
      confirmLabel={canBeMoved ? texts.adminSession.staySignedIn : texts.adminSession.understood}
      isBusy={isExtending}
      title={texts.adminSession.endsSoonTitle}
      onClose={closeWarning}
      onConfirm={() => void confirmWarning()}
    >
      {canBeMoved ? texts.adminSession.endsSoonIdle : texts.adminSession.endsSoonLatest}
    </ConfirmDialog>
  );
}
