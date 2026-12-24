import { LanguageSwitch } from "@/shared/components/LanguageSwitch";
import { useLanguage } from "@/shared/language/use-language";

export function StartPage() {
  const { texts } = useLanguage();
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-3xl font-semibold">{texts.shopName}</h1>
      <p className="my-2">{texts.page.startText}</p>
      <LanguageSwitch />
    </main>
  );
}
