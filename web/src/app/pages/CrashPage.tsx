import { useLanguage } from "@/shared/language/use-language";

/** Shown instead of a blank screen when a page throws while it renders. */
export function CrashPage() {
  const { texts } = useLanguage();
  return (
    <main className="mx-auto max-w-2xl p-8">
      <div role="alert">
        <h1 className="text-3xl font-semibold">{texts.page.crashTitle}</h1>
        <button
          className="mt-4 rounded-control bg-brand px-4 py-2 text-white"
          type="button"
          onClick={() => window.location.reload()}
        >
          {texts.page.reloadPage}
        </button>
      </div>
    </main>
  );
}
