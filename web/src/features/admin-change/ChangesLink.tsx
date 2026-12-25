import { Link } from "react-router";
import { useLanguage } from "@/shared/language/use-language";

type ChangesLinkProps = { targetId: string };

/** From a product, a category, an order or a user to what admins did to it. */
export function ChangesLink({ targetId }: ChangesLinkProps) {
  const { texts } = useLanguage();
  return (
    <Link
      className="ml-auto inline-flex min-h-11 items-center text-brand underline underline-offset-4"
      to={`/changes?target=${targetId}`}
    >
      {texts.adminChange.whoChangedIt}
    </Link>
  );
}
