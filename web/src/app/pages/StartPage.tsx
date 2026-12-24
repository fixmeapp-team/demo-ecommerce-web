import { PageHeading } from "@/shared/components/PageHeading";
import { useLanguage } from "@/shared/language/use-language";

export function StartPage() {
  const { texts } = useLanguage();
  return (
    <>
      <PageHeading title={texts.shopName} />
      <p>{texts.page.startText}</p>
    </>
  );
}
