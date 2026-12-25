import { formatMoney } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";

type MoneyTextProps = {
  /** In the smallest unit of the currency, as the API has it. */
  exactAmount: number;
  currencyCode: string;
  className?: string;
};

export function MoneyText({ exactAmount, currencyCode, className }: MoneyTextProps) {
  const { languageCode } = useLanguage();
  return <span className={className}>{formatMoney(exactAmount, currencyCode, languageCode)}</span>;
}
