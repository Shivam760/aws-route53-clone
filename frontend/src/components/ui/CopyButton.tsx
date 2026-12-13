"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      aria-label={label ?? `Copy ${value}`}
      className="inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--aws-text-secondary)] hover:border-[var(--aws-primary)] hover:text-[var(--aws-primary)]"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-[var(--aws-status-success)]" aria-hidden="true" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" aria-hidden="true" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
}
