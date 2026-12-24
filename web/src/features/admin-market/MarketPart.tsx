import { useForm } from "react-hook-form";
import type { AdminMarket } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { TextField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PagePart } from "@/shared/components/PagePart";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { showToast } from "@/shared/components/toast-store";
import type { PartWatcher } from "@/shared/form/changed-parts";
import { makeTextRules } from "@/shared/form/form-rules";
import { showFormProblem } from "@/shared/form/show-form-problem";
import { LARGEST_NUMBER, readWholeNumber } from "@/shared/form/whole-number";
import { formatCountry, formatNumber, getCurrencySymbol } from "@/shared/format/format-value";
import { findLanguage } from "@/shared/language/language-code";
import { useLanguage } from "@/shared/language/use-language";
import { useChangeMarket } from "./market-list";
import { MarketStepButton } from "./MarketStepButton";

const LONGEST_NAME = 255;

type MarketValues = { name: string; position: string };

const makeValues = ({ name, position }: AdminMarket): MarketValues => ({ name, position: String(position) });

type MarketPartProps = { market: AdminMarket; onPartChange: PartWatcher };

/** One market: what never changes, its name and place, and whether it is open or the default. */
export function MarketPart({ market, onPartChange }: MarketPartProps) {
  const { texts, languageCode } = useLanguage();
  const changeMarket = useChangeMarket();
  const { register, handleSubmit, setError, reset, formState } = useForm<MarketValues>({
    defaultValues: makeValues(market),
  });
  const { errors: fieldErrors, isDirty, isSubmitting } = formState;

  const sendForm = handleSubmit(async ({ name, position }) => {
    try {
      const changedMarket = await changeMarket(market.code, {
        name: name.trim(),
        position: readWholeNumber(position, LARGEST_NUMBER) ?? market.position,
      });
      reset(makeValues(changedMarket));
      showToast(texts.adminMarket.saved(changedMarket.name));
    } catch (thrownError) {
      showFormProblem(thrownError, { setError, fieldNames: ["name", "position"], texts });
    }
  });

  return (
    <PagePart
      badges={
        <>
          {market.is_default && <StatusBadge tone="brand">{texts.adminMarket.defaultMarket}</StatusBadge>}
          <StatusBadge tone={market.is_active ? "neutral" : "warning"}>
            {market.is_active ? texts.adminMarket.isOpen : texts.adminMarket.isClosed}
          </StatusBadge>
        </>
      }
      hasChanges={isDirty}
      title={market.name}
      onPartChange={onPartChange}
    >
      <MarketFacts market={market} />
      <form className="flex flex-col gap-4" noValidate onSubmit={sendForm}>
        {fieldErrors.root?.formProblem && (
          <NoticeMessage tone="danger">{fieldErrors.root.formProblem.message}</NoticeMessage>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            error={fieldErrors.name?.message}
            hint={texts.adminMarket.nameHint}
            label={texts.adminMarket.name}
            lang={market.locale}
            {...register("name", makeTextRules(texts, LONGEST_NAME))}
          />
          <TextField
            error={fieldErrors.position?.message}
            hint={texts.adminCatalog.positionHint}
            inputMode="numeric"
            label={texts.adminCatalog.position}
            {...register("position", {
              validate: (numberText) =>
                readWholeNumber(numberText, LARGEST_NUMBER) !== undefined ||
                texts.adminCatalog.wrongNumber(formatNumber(LARGEST_NUMBER, languageCode)),
            })}
          />
        </div>
        <ActionButton className="self-start" isBusy={isSubmitting} type="submit">
          {texts.adminCatalog.savePart(market.name)}
        </ActionButton>
      </form>
      <MarketSteps market={market} />
    </PagePart>
  );
}

type MarketFactsProps = { market: AdminMarket };

/** Prices, orders and texts depend on these, so they never change. */
function MarketFacts({ market }: MarketFactsProps) {
  const { texts, languageCode } = useLanguage();
  const { locale, currency, country_code: countryCode } = market;
  const textLanguage = findLanguage(locale);
  const factItems = [
    [
      texts.adminMarket.language,
      textLanguage === undefined ? locale : texts.common.languageNames[textLanguage],
    ],
    [texts.adminMarket.currency, `${currency} (${getCurrencySymbol(currency)})`],
    [
      texts.adminMarket.deliversTo,
      countryCode === null ? texts.adminMarket.otherCountries : formatCountry(countryCode, languageCode),
    ],
    [texts.adminMarket.address, `/${market.code}`],
  ] as const;
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-2">
      {factItems.map(([factLabel, factText]) => (
        <div key={factLabel}>
          <dt className="text-sm text-ink-soft">{factLabel}</dt>
          <dd>{factText}</dd>
        </div>
      ))}
    </dl>
  );
}

type MarketStepsProps = { market: AdminMarket };

/** Each step is asked for, and says who sees a difference. The default market can only be replaced. */
function MarketSteps({ market }: MarketStepsProps) {
  const { texts } = useLanguage();
  if (market.is_default) return <p className="text-ink-soft">{texts.adminMarket.defaultHint}</p>;
  const { code: marketCode, name: marketName } = market;
  return (
    <div className="flex flex-wrap gap-3 border-t border-line pt-4">
      {market.is_active ? (
        <>
          <MarketStepButton
            changeBody={{ is_default: true }}
            doneText={texts.adminMarket.defaultDone(marketName)}
            explanation={texts.adminMarket.defaultText}
            label={texts.adminMarket.makeDefault(marketName)}
            market={market}
            question={texts.adminMarket.defaultQuestion(marketName)}
          />
          <MarketStepButton
            changeBody={{ is_active: false }}
            doneText={texts.adminMarket.closeDone(marketName)}
            explanation={texts.adminMarket.closeText(marketCode)}
            isDangerous
            label={texts.adminMarket.close(marketName)}
            market={market}
            question={texts.adminMarket.closeQuestion(marketName)}
          />
        </>
      ) : (
        <MarketStepButton
          changeBody={{ is_active: true }}
          doneText={texts.adminMarket.openDone(marketName)}
          explanation={texts.adminMarket.openText}
          label={texts.adminMarket.open(marketName)}
          market={market}
          question={texts.adminMarket.openQuestion(marketName)}
        />
      )}
    </div>
  );
}
