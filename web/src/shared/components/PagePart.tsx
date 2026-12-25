import { useEffect, useId, type ReactNode } from "react";
import { StatusBadge } from "./StatusBadge";
import type { PartWatcher } from "@/shared/form/changed-parts";
import { useLanguage } from "@/shared/language/use-language";

type PagePartProps = {
  title: string;
  /** Next to the title. */
  badges?: ReactNode;
  hasChanges?: boolean;
  onPartChange?: PartWatcher;
  children: ReactNode;
};

/** A titled part of a page with several forms. It says when something in it is not saved. */
export function PagePart({ title, badges, hasChanges = false, onPartChange, children }: PagePartProps) {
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
        {badges}
        {hasChanges && <StatusBadge tone="warning">{texts.form.notSaved}</StatusBadge>}
      </div>
      {children}
    </section>
  );
}
