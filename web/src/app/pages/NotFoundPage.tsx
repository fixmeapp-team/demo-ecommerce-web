import { ButtonLink } from "@/shared/components/ActionButton";
import { PageHeading } from "@/shared/components/PageHeading";
import { useLanguage } from "@/shared/language/use-language";

export function NotFoundPage() {
  const { texts } = useLanguage();
  return (
    <>
      <PageHeading title={texts.page.notFoundTitle} />
      <ButtonLink to="/">{texts.common.backHome}</ButtonLink>
    </>
  );
}
