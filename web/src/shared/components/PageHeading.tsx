import type { ReactNode } from "react";
import { useLanguage } from "@/shared/language/use-language";

type PageHeadingProps = { title: string; children?: ReactNode };

/** The title of the page and of the browser tab, with actions next to it. */
export function PageHeading({ title, children }: PageHeadingProps) {
  const { texts } = useLanguage();
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <title>{`${title} · ${texts.shopName}`}</title>
      <h1 className="text-2xl font-bold wrap-anywhere sm:text-3xl">{title}</h1>
      {children}
    </div>
  );
}
