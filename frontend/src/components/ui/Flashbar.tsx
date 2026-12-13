"use client";

import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { useFlashbar, type FlashbarType } from "@/hooks/useFlashbar";
import { cn } from "@/lib/cn";

const STYLES: Record<FlashbarType, { box: string; Icon: typeof Info }> = {
  info: {
    box: "border-[var(--aws-status-info)] bg-[var(--aws-status-info-bg)] text-[var(--aws-text-primary)]",
    Icon: Info,
  },
  success: {
    box: "border-[var(--aws-status-success)] bg-[var(--aws-status-success-bg)] text-[var(--aws-text-primary)]",
    Icon: CheckCircle2,
  },
  warning: {
    box: "border-[var(--aws-status-warning)] bg-[var(--aws-status-warning-bg)] text-[var(--aws-text-primary)]",
    Icon: TriangleAlert,
  },
  error: {
    box: "border-[var(--aws-status-danger)] bg-[var(--aws-status-danger-bg)] text-[var(--aws-text-primary)]",
    Icon: AlertCircle,
  },
};

export function Flashbar() {
  const { messages, dismissMessage } = useFlashbar();

  if (messages.length === 0) {
    return null;
  }

  return (
    <div role="status" aria-live="polite" className="mb-4 flex flex-col gap-2">
      {messages.map((msg) => {
        const { box, Icon } = STYLES[msg.type];
        return (
          <div
            key={msg.id}
            className={cn(
              "flex items-start justify-between gap-3 rounded-[6px] border px-4 py-2.5 text-[13px]",
              box
            )}
          >
            <div className="flex items-start gap-2.5">
              <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">{msg.header}</p>
                {msg.content ? (
                  <p className="mt-0.5 text-[12px] text-[var(--aws-text-secondary)]">
                    {msg.content}
                  </p>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismissMessage(msg.id)}
              className="cursor-pointer rounded p-0.5 text-[var(--aws-text-secondary)] hover:text-[var(--aws-text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
