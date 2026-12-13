"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export interface DrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

export function Drawer({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
}: DrawerProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = "";
    }
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={handleClose}
      className="fixed inset-y-0 right-0 left-auto m-0 hidden h-dvh max-h-dvh w-full max-w-2xl flex-col border-l border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-0 text-[var(--aws-text-primary)] shadow-2xl open:flex"
    >
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--aws-border-subtle)] px-6 py-4">
        <div className="min-w-0">
          <h1 id={titleId} className="text-[18px] font-bold text-[var(--aws-text-primary)]">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-0.5 text-[12px] text-[var(--aws-text-secondary)]">{subtitle}</p>
          ) : null}
        </div>
        <button
          type="button"
          aria-label="Close drawer"
          onClick={handleClose}
          className="cursor-pointer rounded p-1 text-[var(--aws-text-secondary)] hover:bg-[var(--aws-surface-alt)] hover:text-[var(--aws-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aws-primary)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>

      {footer ? (
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--aws-border-subtle)] bg-[var(--aws-surface-alt)] px-6 py-3.5">
          {footer}
        </div>
      ) : null}
    </dialog>
  );
}
