import type { UseMutationResult } from "@tanstack/react-query";
import { useState } from "react";
import { describeProblem, hasProblemCode } from "@/shared/api/api-problem";
import type { Order } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { showToast } from "@/shared/components/toast-store";
import { useLanguage } from "@/shared/language/use-language";

type OrderActionButtonProps = {
  /** On the button and in the question. */
  label: string;
  question: string;
  explanation: string;
  doneText: string;
  isDangerous?: boolean;
  orderAction: UseMutationResult<Order, Error, void>;
};

/** Asks, and then takes the order to its next status. */
export function OrderActionButton(buttonProps: OrderActionButtonProps) {
  const { label, question, explanation, doneText, isDangerous = false, orderAction } = buttonProps;
  const { texts } = useLanguage();
  const [isAsking, setIsAsking] = useState(false);

  const runAction = async () => {
    try {
      await orderAction.mutateAsync();
      showToast(doneText);
    } catch (thrownError) {
      if (!hasProblemCode(thrownError, "invalid_state")) return; // Stays open and shows the problem.
      showToast(texts.order.changedMeanwhile, { isProblem: true });
    }
    setIsAsking(false);
  };

  return (
    <>
      <ActionButton
        look={isDangerous ? "secondary" : "primary"}
        onClick={() => {
          orderAction.reset();
          setIsAsking(true);
        }}
      >
        {label}
      </ActionButton>
      {isAsking && (
        <ConfirmDialog
          confirmLabel={label}
          isBusy={orderAction.isPending}
          isDangerous={isDangerous}
          title={question}
          onClose={() => setIsAsking(false)}
          onConfirm={() => void runAction()}
        >
          <p>{explanation}</p>
          {orderAction.error && (
            <NoticeMessage className="mt-3" tone="danger">
              {describeProblem(orderAction.error, texts)}
            </NoticeMessage>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}
