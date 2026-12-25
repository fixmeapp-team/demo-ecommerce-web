import { useEffect } from "react";
import { useBlocker } from "react-router";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { useLanguage } from "@/shared/language/use-language";

/** Pass as the `state` of a navigation that needs no question, because everything is saved. */
export const SAVED_STATE = { isSaved: true };

function isSavedState(locationState: unknown): boolean {
  return typeof locationState === "object" && locationState !== null && "isSaved" in locationState;
}

type LeaveGuardProps = {
  hasChanges: boolean;
  /** Names what is not saved, on pages with several forms. */
  changedParts?: string[];
};

/** Asks before a form with unsaved changes is left. */
export function LeaveGuard({ hasChanges, changedParts = [] }: LeaveGuardProps) {
  const { texts } = useLanguage();
  const pageBlocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasChanges && currentLocation.pathname !== nextLocation.pathname && !isSavedState(nextLocation.state),
  );

  // Closing the tab or loading another site: the browser asks with its own words.
  useEffect(() => {
    if (!hasChanges) return;
    const askBrowser = (unloadEvent: BeforeUnloadEvent) => unloadEvent.preventDefault();
    addEventListener("beforeunload", askBrowser);
    return () => removeEventListener("beforeunload", askBrowser);
  }, [hasChanges]);

  if (pageBlocker.state !== "blocked") return null;
  return (
    <ConfirmDialog
      confirmLabel={texts.form.leavePage}
      isDangerous
      title={texts.form.leaveQuestion}
      onClose={() => pageBlocker.reset()}
      onConfirm={() => pageBlocker.proceed()}
    >
      {changedParts.length === 0 ? texts.form.leaveText : texts.form.leaveParts(changedParts.join(", "))}
    </ConfirmDialog>
  );
}
