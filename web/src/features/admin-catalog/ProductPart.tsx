import { useEffect, useId, type ReactNode } from "react";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { useLanguage } from "@/shared/language/use-language";

/** Tells the page which of its parts would be lost. */
export type PartWatcher = (partTitle: string, hasChanges: boolean) => void;

type ProductPartProps = {
  title: string;
  hasChanges?: boolean;
  onPartChange?: PartWatcher;
  children: ReactNode;
};

/** A titled part of the product page. It says when something in it is not saved. */
export function ProductPart({ title, hasChanges = false, onPartChange, children }: ProductPartProps) {
  const { texts } = useLanguage();
  const titleId = useId();

  useEffect(() => {
    onPartChange?.(title, hasChanges);
    return () => onPartChange?.(title, false);
  }, [hasChanges, onPartChange, title]);

  return (
    <section
      aria-labelledby={titleId}
      className="flex max-w-4xl flex-col gap-4 rounded-panel border border-line bg-surface p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold" id={titleId}>
          {title}
        </h2>
        {hasChanges && <StatusBadge tone="warning">{texts.adminCatalog.notSaved}</StatusBadge>}
      </div>
      {children}
    </section>
  );
}
