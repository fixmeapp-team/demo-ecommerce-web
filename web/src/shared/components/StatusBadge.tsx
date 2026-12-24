import type { ReactNode } from "react";
import { joinClasses } from "./join-classes";

export type BadgeTone = "brand" | "neutral" | "warning" | "danger";

const TONE_CLASS_MAP: Record<BadgeTone, string> = {
  brand: "bg-brand-soft text-brand-strong",
  neutral: "bg-line text-ink",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger-strong",
};

type StatusBadgeProps = { tone: BadgeTone; children: ReactNode };

export function StatusBadge({ tone, children }: StatusBadgeProps) {
  return (
    <span
      className={joinClasses(
        "inline-block rounded-full px-3 py-0.5 text-sm font-medium whitespace-nowrap",
        TONE_CLASS_MAP[tone],
      )}
    >
      {children}
    </span>
  );
}
