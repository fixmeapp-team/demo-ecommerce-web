import { Link } from "react-router";
import type { AdminChange } from "@/shared/api/contract-models";
import { formatDateTime, formatPersonName } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { listChangedValues, type ChangedValue, type ValueContext } from "./describe-value";

/** More lines than this are folded, such as those of a new product. */
const OPEN_LINE_LIMIT = 4;

function getTargetAddress({ action, target_type: targetType, target_id: targetId }: AdminChange) {
  if (action.endsWith(".deleted")) return undefined;
  const sectionMap: Partial<Record<string, string>> = {
    product: `/products/${targetId}`,
    category: `/categories/${targetId}`,
    order: `/orders/${targetId}`,
    user: `/users/${targetId}`,
    market: "/markets",
  };
  return sectionMap[targetType];
}

type ChangeEntryProps = Pick<ValueContext, "categoryItems" | "marketItems"> & { adminChange: AdminChange };

/** One record: what was done, to what, by whom, when, and the old and new values. */
export function ChangeEntry({ adminChange, categoryItems, marketItems }: ChangeEntryProps) {
  const { texts, languageCode } = useLanguage();
  const { action, admin: doneBy, target_label: targetLabel, ip_address: ipAddress } = adminChange;
  const actionLabels: Partial<Record<string, string>> = texts.adminChange.actions;
  const targetAddress = getTargetAddress(adminChange);
  const shownLabel =
    adminChange.target_type === "market"
      ? (marketItems.find((market) => market.code === targetLabel)?.name ?? targetLabel)
      : targetLabel;
  const changedValues = listChangedValues(adminChange.changed_fields, {
    texts,
    languageCode,
    categoryItems,
    marketItems,
  });
  const valueList = <ChangedValueList action={action} changedValues={changedValues} />;
  return (
    <li className="rounded-panel border border-line bg-surface p-4 wrap-anywhere">
      <p>
        <span className="font-semibold">{actionLabels[action] ?? action}</span>
        {": "}
        {targetAddress ? (
          <Link className="text-brand underline underline-offset-4" to={targetAddress}>
            {shownLabel}
          </Link>
        ) : (
          shownLabel
        )}
      </p>
      <p className="text-sm text-ink-soft">
        {formatDateTime(adminChange.created_at, languageCode)}
        {" · "}
        {doneBy ? `${formatPersonName(doneBy, languageCode)} (${doneBy.email})` : texts.adminChange.onServer}
        {ipAddress !== null && ` · ${ipAddress}`}
      </p>
      {changedValues.length > OPEN_LINE_LIMIT ? (
        <details className="mt-2">
          <summary className="cursor-pointer py-1">
            {texts.adminChange.showFields(changedValues.length)}
          </summary>
          {valueList}
        </details>
      ) : (
        valueList
      )}
    </li>
  );
}

type ChangedValueListProps = { action: string; changedValues: ChangedValue[] };

/** Something new has no old values, and something deleted no new ones. */
function ChangedValueList({ action, changedValues }: ChangedValueListProps) {
  const { texts } = useLanguage();
  if (changedValues.length === 0) return null;
  return (
    <dl className="mt-2 flex flex-col gap-1">
      {changedValues.map(({ label, oldText, newText }) => (
        <div key={label}>
          <dt className="inline text-ink-soft">{label}: </dt>
          <dd className="inline whitespace-pre-line">
            {!action.endsWith(".created") && (
              <>
                <span className="sr-only">{texts.adminChange.before} </span>
                <del className="text-ink-soft">{oldText}</del>
              </>
            )}
            {!action.endsWith(".created") && !action.endsWith(".deleted") && <span aria-hidden> → </span>}
            {!action.endsWith(".deleted") && (
              <>
                <span className="sr-only"> {texts.adminChange.after} </span>
                <ins className="font-medium no-underline">{newText}</ins>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
