import { useEffect, useRef, type ReactNode } from "react";
import { ScrollRestoration, useLocation } from "react-router";
import { ToastArea } from "@/shared/components/ToastArea";
import { useLanguage } from "@/shared/language/use-language";

type PageFrameProps = { header: ReactNode; footer?: ReactNode; children: ReactNode };

/** What both layouts share: the link that skips the header, the focus after a page change, messages. */
export function PageFrame({ header, footer, children }: PageFrameProps) {
  const { texts } = useLanguage();
  const { pathname: pagePath } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const shownPath = useRef(pagePath);

  // A new page is read from its start, not from the link that was clicked.
  useEffect(() => {
    if (shownPath.current === pagePath) return;
    shownPath.current = pagePath;
    mainRef.current?.focus({ preventScroll: true });
  }, [pagePath]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        className="sr-only z-50 rounded-control bg-surface px-4 py-3 focus:not-sr-only focus:absolute focus:m-2"
        href="#page-content"
      >
        {texts.page.skipToContent}
      </a>
      {header}
      <main
        ref={mainRef}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 focus:outline-none sm:py-8"
        id="page-content"
        tabIndex={-1}
      >
        {children}
      </main>
      {footer}
      <ToastArea />
      <ScrollRestoration />
    </div>
  );
}
