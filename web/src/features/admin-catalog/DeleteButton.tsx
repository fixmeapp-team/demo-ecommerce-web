import { useState } from "react";
import { describeProblem, hasProblemCode } from "@/shared/api/api-problem";
import { ActionButton } from "@/shared/components/ActionButton";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { showToast } from "@/shared/components/toast-store";
import { useLanguage } from "@/shared/language/use-language";

type DeleteButtonProps = {
  question: string;
  explanation: string;
  /** Shown when the API answers `invalid_state`. */
  refusedText?: string;
  /** Deletes, and leaves the page. */
  onDelete: () => Promise<void>;
};

export function DeleteButton({ question, explanation, refusedText, onDelete }: DeleteButtonProps) {
  const { texts } = useLanguage();
  const [isAsking, setIsAsking] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problemText, setProblemText] = useState<string>();

  const runDelete = async () => {
    setIsBusy(true);
    try {
      await onDelete();
      showToast(texts.adminCatalog.deleted);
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
        {texts.adminCatalog.delete}
      </ActionButton>
      {isAsking && (
        <ConfirmDialog
          confirmLabel={texts.adminCatalog.delete}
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
