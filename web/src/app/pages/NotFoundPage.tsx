import { Link } from "react-router";
import { useLanguage } from "@/shared/language/use-language";

export function NotFoundPage() {
  const { texts } = useLanguage();
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-3xl font-semibold">{texts.page.notFoundTitle}</h1>
      <Link className="mt-4 inline-block underline" to="/">
        {texts.common.backHome}
      </Link>
    </main>
  );
}
