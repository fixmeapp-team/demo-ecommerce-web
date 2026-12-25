import { useState } from "react";
import { Link } from "react-router";
import { describeProblem, hasProblemCode } from "@/shared/api/api-problem";
import type { AdminMarket, FieldError, UpdateMarketRequest } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { showToast } from "@/shared/components/toast-store";
import { useLanguage } from "@/shared/language/use-language";
import { useChangeMarket } from "./market-list";

type MarketStepButtonProps = {
  market: AdminMarket;
  changeBody: UpdateMarketRequest;
  label: string;
  question: string;
  explanation: string;
  doneText: string;
  isDangerous?: boolean;
};

/** Opens, closes or promotes a market, after a question. The button may be gone afterwards. */
export function MarketStepButton(stepProps: MarketStepButtonProps) {
  const { market, changeBody, label, question, explanation, doneText, isDangerous = false } = stepProps;
  const { texts } = useLanguage();
  const changeMarket = useChangeMarket();
  const [isAsking, setIsAsking] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problemText, setProblemText] = useState<string>();
  const [missingItems, setMissingItems] = useState<FieldError[]>([]);

  const runStep = async () => {
    setIsBusy(true);
    try {
      await changeMarket(market.code, changeBody);
      showToast(doneText);
      setIsAsking(false);
    } catch (thrownError) {
      if (hasProblemCode(thrownError, "names_missing")) {
        setMissingItems(thrownError.fieldErrors);
        setIsAsking(false);
      } else {
        setProblemText(describeProblem(thrownError, texts));
      }
    }
    setIsBusy(false);
  };

  return (
    <>
      <ActionButton
        look="secondary"
        onClick={() => {
          setProblemText(undefined);
          setMissingItems([]);
          setIsAsking(true);
        }}
      >
        {label}
      </ActionButton>
      {missingItems.length > 0 && <MissingNames market={market} missingItems={missingItems} />}
      {isAsking && (
        <ConfirmDialog
          confirmLabel={label}
          isBusy={isBusy}
          isDangerous={isDangerous}
          title={question}
          onClose={() => setIsAsking(false)}
          onConfirm={() => void runStep()}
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

type MissingNamesProps = { market: AdminMarket; missingItems: FieldError[] };

/** How many names stop the change, and where to write them. */
function MissingNames({ market, missingItems }: MissingNamesProps) {
  const { texts } = useLanguage();
  return (
    <NoticeMessage className="order-first w-full" tone="danger">
      <p className="font-semibold">{texts.adminMarket.namesMissing}</p>
      <p>{missingItems.map(({ message: missingText }) => missingText).join(" ")}</p>
      <Link
        className="underline underline-offset-4"
        to={`/categories?missing=${market.locale.split("-")[0] ?? ""}`}
      >
        {texts.adminMarket.showThem}
      </Link>
    </NoticeMessage>
  );
}
