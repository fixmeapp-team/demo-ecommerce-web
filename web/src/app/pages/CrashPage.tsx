import { useLanguage } from "@/shared/language/use-language";

/** Shown instead of a blank screen when a page throws while it renders. */
export function CrashPage() {
  const { texts } = useLanguage();
  return (
    <main className="mx-auto max-w-2xl p-8" role="alert">
      <h1 className="text-3xl font-semibold">{texts.page.crashTitle}</h1>
      <button className="mt-4 underline" type="button" onClick={() => window.location.reload()}>
        {texts.page.reloadPage}
      </button>
    </main>
  );
}
