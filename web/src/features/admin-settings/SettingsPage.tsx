import { useState } from "react";
import { Link } from "react-router";
import { ApiProblem, describeProblem, hasProblemCode } from "@/shared/api/api-problem";
import type { FieldError } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { SelectField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { LoadingState, ProblemState } from "@/shared/components/PageState";
import { showToast } from "@/shared/components/toast-store";
import { isLanguageCode, LANGUAGE_CODES, type LanguageCode } from "@/shared/language/language-code";
import { useLanguage } from "@/shared/language/use-language";
import { useSettingsActions, useShopSettings } from "./settings-api";

export function SettingsPage() {
  const { texts } = useLanguage();
  const { data: shopSettings, error: settingsError, refetch: reloadSettings } = useShopSettings();
  const renderSettings = () => {
    if (shopSettings !== undefined) {
      const savedLanguage = shopSettings.default_language;
      return <LanguageForm key={savedLanguage} savedLanguage={savedLanguage} />;
    }
    return settingsError ? (
      <ProblemState problem={settingsError} onRetry={() => void reloadSettings()} />
    ) : (
      <LoadingState />
    );
  };
  return (
    <>
      <PageHeading title={texts.adminSettings.title} />
      {renderSettings()}
    </>
  );
}

type LanguageFormProps = { savedLanguage: string };

function LanguageForm({ savedLanguage }: LanguageFormProps) {
  const { texts } = useLanguage();
  const { changeLanguage } = useSettingsActions();
  const [chosenCode, setChosenCode] = useState(savedLanguage);
  const [isAsking, setIsAsking] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problemText, setProblemText] = useState<string>();
  const [missingItems, setMissingItems] = useState<{ newLanguage: LanguageCode; errorItems: FieldError[] }>();

  const saveLanguage = async (newLanguage: LanguageCode) => {
    setIsBusy(true);
    try {
      await changeLanguage(newLanguage);
      showToast(texts.adminSettings.languageDone);
      setIsAsking(false);
    } catch (thrownError) {
      if (thrownError instanceof ApiProblem && hasProblemCode(thrownError, "names_missing")) {
        setMissingItems({ newLanguage, errorItems: thrownError.fieldErrors });
        setIsAsking(false);
      } else {
        setProblemText(describeProblem(thrownError, texts));
      }
    }
    setIsBusy(false);
  };

  return (
    <form
      className="flex max-w-xl flex-col items-start gap-4 rounded-panel border border-line bg-surface p-4 sm:p-6"
      onSubmit={(submitEvent) => {
        submitEvent.preventDefault();
        setProblemText(undefined);
        setMissingItems(undefined);
        setIsAsking(true);
      }}
    >
      <SelectField
        className="w-full"
        hint={texts.adminSettings.languageHint}
        label={texts.adminSettings.defaultLanguage}
        value={chosenCode}
        onChange={(changeEvent) => setChosenCode(changeEvent.target.value)}
      >
        {LANGUAGE_CODES.map((languageCode) => (
          <option key={languageCode} value={languageCode}>
            {texts.adminSettings.languageNames[languageCode]}
          </option>
        ))}
      </SelectField>
      {missingItems && <MissingNames {...missingItems} />}
      <ActionButton disabled={chosenCode === savedLanguage} type="submit">
        {texts.adminSettings.changeLanguage}
      </ActionButton>
      {isAsking && isLanguageCode(chosenCode) && (
        <ConfirmDialog
          confirmLabel={texts.adminSettings.changeLanguage}
          isBusy={isBusy}
          title={texts.adminSettings.languageQuestion(texts.adminSettings.languageNames[chosenCode])}
          onClose={() => setIsAsking(false)}
          onConfirm={() => void saveLanguage(chosenCode)}
        >
          <p>{texts.adminSettings.languageText}</p>
          {problemText && (
            <NoticeMessage className="mt-3" tone="danger">
              {problemText}
            </NoticeMessage>
          )}
        </ConfirmDialog>
      )}
    </form>
  );
}

type MissingNamesProps = { newLanguage: LanguageCode; errorItems: FieldError[] };

/** How many names stop the change, and where to write them. */
function MissingNames({ newLanguage, errorItems }: MissingNamesProps) {
  const { texts } = useLanguage();
  const listAddressMap: Partial<Record<string, string>> = {
    products: `/products?state=shown&missing=${newLanguage}`,
    categories: `/categories?missing=${newLanguage}`,
  };
  return (
    <NoticeMessage className="w-full" tone="danger">
      <p className="font-semibold">{texts.adminSettings.namesMissing}</p>
      <ul className="mt-2 flex flex-col gap-2">
        {errorItems.map(({ field: listName, message: missingText }) => (
          <li key={listName}>
            {missingText}{" "}
            {listAddressMap[listName] && (
              <Link className="underline underline-offset-4" to={listAddressMap[listName]}>
                {texts.adminSettings.showThem}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </NoticeMessage>
  );
}
