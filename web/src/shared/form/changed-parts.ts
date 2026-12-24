import { useCallback, useState } from "react";

/** Tells the page which of its parts would be lost. */
export type PartWatcher = (partTitle: string, hasChanges: boolean) => void;

/** For a page with several forms: which of them have changes that are not saved. */
export function useChangedParts() {
  const [changedParts, setChangedParts] = useState<string[]>([]);
  const watchPart: PartWatcher = useCallback(
    (partTitle, hasChanges) =>
      setChangedParts((oldParts) => {
        if (oldParts.includes(partTitle) === hasChanges) return oldParts;
        return hasChanges ? [...oldParts, partTitle] : oldParts.filter((oldTitle) => oldTitle !== partTitle);
      }),
    [],
  );
  return { changedParts, watchPart };
}
