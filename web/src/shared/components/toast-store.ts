import { useSyncExternalStore } from "react";

export type ToastItem = { id: number; toastText: string; isProblem: boolean };

const TOAST_LIFETIME_MS = 6_000;
const PROBLEM_LIFETIME_MS = 15_000;

let toastItems: ToastItem[] = [];
let lastToastId = 0;
const changeListeners = new Set<() => void>();

function replaceToasts(newToastItems: ToastItem[]) {
  toastItems = newToastItems;
  for (const notifyListener of changeListeners) notifyListener();
}

export function hideToast(toastId: number) {
  replaceToasts(toastItems.filter((toastItem) => toastItem.id !== toastId));
}

export function hideAllToasts() {
  replaceToasts([]);
}

/** Shows a short message over the page for a few seconds, for results that have no place in the page. */
export function showToast(toastText: string, { isProblem = false } = {}) {
  lastToastId += 1;
  const toastId = lastToastId;
  replaceToasts([...toastItems, { id: toastId, toastText, isProblem }]);
  setTimeout(() => hideToast(toastId), isProblem ? PROBLEM_LIFETIME_MS : TOAST_LIFETIME_MS);
}

export function useToastItems(): ToastItem[] {
  return useSyncExternalStore(
    (notifyListener) => {
      changeListeners.add(notifyListener);
      return () => changeListeners.delete(notifyListener);
    },
    () => toastItems,
  );
}
