import { useLanguage } from "@/shared/language/use-language";
import { joinClasses } from "./join-classes";
import { hideToast, useToastItems } from "./toast-store";

/** Shows the messages of `showToast`. Stays in the page, so that screen readers notice new ones. */
export function ToastArea() {
  const { texts } = useLanguage();
  const toastItems = useToastItems();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2"
      role="status"
    >
      {toastItems.map((toastItem) => (
        <div
          key={toastItem.id}
          className={joinClasses(
            "pointer-events-auto flex max-w-lg items-center gap-4 rounded-control px-4 py-3 text-white shadow-lg",
            toastItem.isProblem ? "bg-danger-strong" : "bg-ink",
          )}
        >
          <span>{toastItem.toastText}</span>
          <button className="underline" type="button" onClick={() => hideToast(toastItem.id)}>
            {texts.common.close}
          </button>
        </div>
      ))}
    </div>
  );
}
