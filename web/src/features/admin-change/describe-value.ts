import { getStatusLabel } from "@/features/order/OrderStatusBadge";
import type { Category, Market } from "@/shared/api/contract-models";
import { formatMoney, formatNumber } from "@/shared/format/format-value";
import { isLanguageCode, type LanguageCode } from "@/shared/language/language-code";
import type { InterfaceTexts } from "@/shared/language/text-en";
import { translateText } from "@/shared/language/use-language";

export type ValueContext = {
  texts: InterfaceTexts;
  languageCode: LanguageCode;
  /** To name the category of a product. Deleted ones are not in it. */
  categoryItems: Category[];
  /** To name the market of a listing, and to know its currency. */
  marketItems: Market[];
};

const isObject = (fieldValue: unknown): fieldValue is Record<string, unknown> =>
  typeof fieldValue === "object" && fieldValue !== null && !Array.isArray(fieldValue);

function describeText(
  fieldName: string,
  fieldText: string,
  { texts, languageCode, categoryItems }: ValueContext,
) {
  if (fieldName === "status") return getStatusLabel(fieldText, texts);
  if (fieldName === "default_language" && isLanguageCode(fieldText)) {
    return texts.adminSettings.languageNames[fieldText];
  }
  if (fieldName === "category_id" || fieldName === "parent_id") {
    const namedCategory = categoryItems.find((categoryItem) => categoryItem.id === fieldText);
    return namedCategory ? translateText(namedCategory.name, languageCode) : fieldText;
  }
  return fieldText;
}

/** A recorded value in the words of the admin app. Values it does not know are shown as they are. */
export function describeValue(
  fieldName: string,
  fieldValue: unknown,
  valueContext: ValueContext,
  marketCode?: string,
): string {
  const { texts, languageCode, marketItems } = valueContext;
  if (fieldValue === null || fieldValue === undefined || fieldValue === "") return texts.adminChange.nothing;
  if (typeof fieldValue === "boolean") return fieldValue ? texts.adminChange.yes : texts.adminChange.no;
  if (typeof fieldValue === "number") {
    // Records from before there were markets have no code. Their prices are in đồng.
    const currencyCode =
      marketCode === undefined ? "VND" : marketItems.find((market) => market.code === marketCode)?.currency;
    return fieldName === "price" && currencyCode !== undefined
      ? formatMoney(fieldValue, currencyCode, languageCode)
      : formatNumber(fieldValue, languageCode);
  }
  if (typeof fieldValue === "string") return describeText(fieldName, fieldValue, valueContext);
  if (Array.isArray(fieldValue)) {
    const roleNames: Partial<Record<string, string>> = texts.adminUser.roleNames;
    return fieldValue.map((listItem) => roleNames[String(listItem)] ?? String(listItem)).join(", ");
  }
  return JSON.stringify(fieldValue);
}

export type ChangedValue = { label: string; oldText: string; newText: string };

/** One line for each changed field, and for a text in several languages one for each that changed. */
export function listChangedValues(
  changedFields: Record<string, { old?: unknown; new?: unknown }>,
  valueContext: ValueContext,
): ChangedValue[] {
  const { texts, marketItems } = valueContext;
  const fieldLabels: Partial<Record<string, string>> = texts.adminChange.fields;
  return Object.entries(changedFields).flatMap(([fieldPath, { old: oldValue, new: newValue }]) => {
    // A field of a listing has the market after a dot, such as `price.intl`.
    const [fieldName = fieldPath, marketCode] = fieldPath.split(".");
    const marketName = marketItems.find((market) => market.code === marketCode)?.name ?? marketCode;
    const fieldLabel = `${fieldLabels[fieldName] ?? fieldName}${marketName === undefined ? "" : ` (${marketName})`}`;
    const makeLine = (label: string, oldPart: unknown, newPart: unknown): ChangedValue => ({
      label,
      oldText: describeValue(fieldName, oldPart, valueContext, marketCode),
      newText: describeValue(fieldName, newPart, valueContext, marketCode),
    });
    if (!isObject(oldValue) && !isObject(newValue)) return [makeLine(fieldLabel, oldValue, newValue)];
    const [oldTexts, newTexts] = [oldValue, newValue].map((textMap) => (isObject(textMap) ? textMap : {}));
    return [...new Set([...Object.keys(oldTexts ?? {}), ...Object.keys(newTexts ?? {})])]
      .filter((partName) => oldTexts?.[partName] !== newTexts?.[partName])
      .map((partName) => {
        const partLabel = isLanguageCode(partName) ? texts.adminSettings.languageNames[partName] : partName;
        return makeLine(`${fieldLabel} (${partLabel})`, oldTexts?.[partName], newTexts?.[partName]);
      });
  });
}
