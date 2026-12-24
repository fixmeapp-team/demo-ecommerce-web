import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { useLanguage } from "@/shared/language/use-language";
import { ActionButton } from "./ActionButton";

type ConfirmDialogProps = {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  isDangerous?: boolean;
  isBusy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

/**
 * Asks before something is done. Show it only while it is open. The browser's own
 * modal dialog keeps the focus inside, closes with Escape and gives the focus back.
 */
export function ConfirmDialog(dialogProps: ConfirmDialogProps) {
  const {
    title,
    children,
    confirmLabel,
    isDangerous = false,
    isBusy = false,
    onConfirm,
    onClose,
  } = dialogProps;
  const { texts } = useLanguage();
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  // A layout effect closes the dialog while it is still in the page, which gives the focus back.
  useLayoutEffect(() => {
    const dialogElement = dialogRef.current;
    dialogElement?.showModal();
    return () => dialogElement?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-panel bg-surface p-6 text-ink shadow-xl"
      onCancel={(cancelEvent) => {
        cancelEvent.preventDefault();
        if (!isBusy) onClose();
      }}
    >
      <h2 className="text-xl font-semibold" id={titleId}>
        {title}
      </h2>
      <div className="mt-2 text-ink-soft">{children}</div>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <ActionButton isBusy={isBusy} look="secondary" onClick={onClose}>
          {texts.common.goBack}
        </ActionButton>
        <ActionButton isBusy={isBusy} look={isDangerous ? "danger" : "primary"} onClick={onConfirm}>
          {confirmLabel}
        </ActionButton>
      </div>
    </dialog>
  );
}
