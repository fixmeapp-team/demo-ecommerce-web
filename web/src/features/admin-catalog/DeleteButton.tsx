import { useState } from "react";
import { describeProblem, hasProblemCode } from "@/shared/api/api-problem";
import { ActionButton } from "@/shared/components/ActionButton";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { showToast } from "@/shared/components/toast-store";
import { useLanguage } from "@/shared/language/use-language";

type DeleteButtonProps = {
  /** Without it, "Delete". */
  label?: string;
  /** What is shown afterwards. Without it, "Deleted". */
  doneText?: string;
  question: string;
  explanation: string;
  /** Shown when the API answers `invalid_state`. */
  refusedText?: string;
  /** The button may be gone afterwards, with its page. */
  onDelete: () => Promise<void>;
};

export function DeleteButton({
  question,
  explanation,
  refusedText,
  onDelete,
  ...buttonTexts
}: DeleteButtonProps) {
  const { texts } = useLanguage();
  const { label = texts.adminCatalog.delete, doneText = texts.adminCatalog.deleted } = buttonTexts;
  const [isAsking, setIsAsking] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problemText, setProblemText] = useState<string>();

  const runDelete = async () => {
    setIsBusy(true);
    try {
      await onDelete();
      showToast(doneText);
      setIsAsking(false);
    } catch (thrownError) {
      const isRefused = refusedText !== undefined && hasProblemCode(thrownError, "invalid_state");
      setProblemText(isRefused ? refusedText : describeProblem(thrownError, texts));
    }
    setIsBusy(false);
  };

  return (
    <>
      <ActionButton
        look="secondary"
        onClick={() => {
          setProblemText(undefined);
          setIsAsking(true);
        }}
      >
        {label}
      </ActionButton>
      {isAsking && (
        <ConfirmDialog
          confirmLabel={label}
          isBusy={isBusy}
          isDangerous
          title={question}
          onClose={() => setIsAsking(false)}
          onConfirm={() => void runDelete()}
        >
          <p>{explanation}</p>
          {problemText && (
            <NoticeMessage className="mt-3" tone="danger">
              {problemText}
            </NoticeMessage>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}
