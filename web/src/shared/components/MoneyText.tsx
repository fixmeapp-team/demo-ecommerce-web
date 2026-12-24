import { formatMoney } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";

type MoneyTextProps = { dongAmount: number; className?: string };

export function MoneyText({ dongAmount, className }: MoneyTextProps) {
  const { languageCode } = useLanguage();
  return <span className={className}>{formatMoney(dongAmount, languageCode)}</span>;
}
