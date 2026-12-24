import { useLanguage } from "@/shared/language/use-language";
import { ButtonLink } from "./ActionButton";
import { PageHeading } from "./PageHeading";

/** For an unknown address, and for things that do not exist or are not the user's. */
export function NotFoundMessage() {
  const { texts } = useLanguage();
  return (
    <>
      <PageHeading title={texts.page.notFoundTitle} />
      <p className="mb-4">{texts.page.notFoundText}</p>
      <ButtonLink to="/">{texts.common.backHome}</ButtonLink>
    </>
  );
}
