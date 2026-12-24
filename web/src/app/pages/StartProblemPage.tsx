import { ProblemState } from "@/shared/components/PageState";

type StartProblemPageProps = { problem: unknown; onRetry: () => void };

/** Without its markets, the shop knows neither languages nor currencies, so no page can be shown. */
export function StartProblemPage({ problem, onRetry }: StartProblemPageProps) {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <ProblemState problem={problem} onRetry={onRetry} />
    </main>
  );
}
