import type { ReactNode } from "react";
import { describeProblem } from "@/shared/api/api-problem";
import { useLanguage } from "@/shared/language/use-language";
import { ActionButton } from "./ActionButton";

const STATE_CLASSES =
  "flex flex-col items-center gap-3 rounded-panel border border-line bg-surface px-6 py-12 text-center";

type EmptyStateProps = { title: string; children?: ReactNode };

/** There is nothing to show. `children` says what to do next. */
export function EmptyState({ title, children }: EmptyStateProps) {
  return (
    <div className={STATE_CLASSES}>
      <p className="text-lg font-semibold">{title}</p>
      {children}
    </div>
  );
}

type ProblemStateProps = { problem: unknown; onRetry?: () => void };

/** Something could not be loaded. */
export function ProblemState({ problem, onRetry }: ProblemStateProps) {
  const { texts } = useLanguage();
  return (
    <div className={STATE_CLASSES} role="alert">
      <p>{describeProblem(problem, texts)}</p>
      {onRetry && (
        <ActionButton look="secondary" onClick={onRetry}>
          {texts.common.tryAgain}
        </ActionButton>
      )}
    </div>
  );
}

type LoadingStateProps = { blockCount?: number; className?: string };

/** Gray blocks in the place of what is loading. */
export function LoadingState({ blockCount = 3, className = "flex flex-col gap-4" }: LoadingStateProps) {
  const { texts } = useLanguage();
  return (
    <div role="status">
      <span className="sr-only">{texts.common.loading}</span>
      <div aria-hidden className={className}>
        {Array.from({ length: blockCount }, (_, blockIndex) => (
          <div key={blockIndex} className="h-24 animate-pulse rounded-panel bg-line" />
        ))}
      </div>
    </div>
  );
}

type LoadMoreButtonProps = { hasMore: boolean; isLoadingMore: boolean; onLoadMore: () => void };

export function LoadMoreButton({ hasMore, isLoadingMore, onLoadMore }: LoadMoreButtonProps) {
  const { texts } = useLanguage();
  if (!hasMore) return null;
  return (
    <div className="mt-6 text-center">
      <ActionButton isBusy={isLoadingMore} look="secondary" onClick={onLoadMore}>
        {isLoadingMore ? texts.common.loading : texts.common.loadMore}
      </ActionButton>
    </div>
  );
}
