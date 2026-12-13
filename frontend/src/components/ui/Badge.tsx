import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    "bg-[var(--aws-surface-alt)] text-[var(--aws-text-secondary)] border-[var(--aws-border-default)]",
  info: "bg-[var(--aws-status-info-bg)] text-[var(--aws-status-info)] border-[var(--aws-status-info)]/30",
  success:
    "bg-[var(--aws-status-success-bg)] text-[var(--aws-status-success)] border-[var(--aws-status-success)]/30",
  warning:
    "bg-[var(--aws-status-warning-bg)] text-[var(--aws-status-warning)] border-[var(--aws-status-warning)]/30",
  danger:
    "bg-[var(--aws-status-danger-bg)] text-[var(--aws-status-danger)] border-[var(--aws-status-danger)]/30",
};

export function Badge({
  tone = "neutral",
  monospace = false,
  children,
  className,
}: {
  tone?: BadgeTone;
  monospace?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[4px] border px-2 py-0.5 text-[11px] font-semibold leading-tight",
        TONE_CLASSES[tone],
        monospace && "font-mono-tech",
        className
      )}
    >
      {children}
    </span>
  );
}
