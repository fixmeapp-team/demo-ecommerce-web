import { useSyncExternalStore } from "react";

export type StoredText = {
  readText: () => string | null;
  /** `null` removes it. */
  writeText: (storedText: string | null) => void;
  /** Tells when the text changes, in this tab or in another one. Returns the function that stops it. */
  watchText: (notifyListener: () => void) => () => void;
};

/**
 * One text kept in the browser: in `localStorage`, for every tab and until it is
 * removed, or with `isPerTab` in `sessionStorage`, until the tab is closed. When
 * the browser refuses to store it (blocked or full), it lasts until the page is closed.
 */
export function createStoredText(shortKey: string, { isPerTab = false } = {}): StoredText {
  const getStorage = () => (isPerTab ? sessionStorage : localStorage);
  const storageKey = `demo-shop.${shortKey}`;
  const changeListeners = new Set<() => void>();
  let isStorageRefused = false;
  let memoryText: string | null = null;

  const readText = () => {
    if (isStorageRefused) return memoryText;
    try {
      return getStorage().getItem(storageKey);
    } catch {
      return memoryText;
    }
  };

  const writeText = (storedText: string | null) => {
    memoryText = storedText;
    try {
      if (storedText === null) getStorage().removeItem(storageKey);
      else getStorage().setItem(storageKey, storedText);
      isStorageRefused = false;
    } catch {
      isStorageRefused = true;
    }
    for (const notifyListener of changeListeners) notifyListener();
  };

  const watchText = (notifyListener: () => void) => {
    // The "storage" event comes from other tabs only. Its key is null when everything was cleared.
    const handleStorage = (storageEvent: StorageEvent) => {
      if (storageEvent.key === storageKey || storageEvent.key === null) notifyListener();
    };
    changeListeners.add(notifyListener);
    window.addEventListener("storage", handleStorage);
    return () => {
      changeListeners.delete(notifyListener);
      window.removeEventListener("storage", handleStorage);
    };
  };

  return { readText, writeText, watchText };
}

export function useStoredText(storedText: StoredText): string | null {
  return useSyncExternalStore(storedText.watchText, storedText.readText);
}
