import type { ReactNode } from "react";
import { joinClasses } from "./join-classes";

export type NoticeTone = "info" | "warning" | "danger";

const TONE_CLASS_MAP: Record<NoticeTone, string> = {
  info: "bg-brand-soft text-brand-strong",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger-strong",
};

type NoticeMessageProps = { tone?: NoticeTone; children: ReactNode; className?: string };

/** A message in the page. Problems are read out at once, other messages when there is a pause. */
export function NoticeMessage({ tone = "info", children, className }: NoticeMessageProps) {
  return (
    <div
      className={joinClasses("rounded-control px-4 py-3", TONE_CLASS_MAP[tone], className)}
      role={tone === "danger" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
