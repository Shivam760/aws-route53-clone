"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg";
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  size = "md",
}: ModalProps) {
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
      className={`m-auto w-full rounded-[8px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-0 text-[var(--aws-text-primary)] shadow-lg ${
        size === "lg" ? "max-w-2xl" : "max-w-lg"
      }`}
    >
      <div className="flex items-center justify-between border-b border-[var(--aws-border-subtle)] px-5 py-3.5">
        <h1 id={titleId} className="text-[17px] font-bold text-[var(--aws-text-primary)]">
          {title}
        </h1>
        <button
          type="button"
          aria-label="Close modal"
          onClick={handleClose}
          className="cursor-pointer rounded p-1 text-[var(--aws-text-secondary)] hover:bg-[var(--aws-surface-alt)] hover:text-[var(--aws-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aws-primary)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="px-5 py-4">{children}</div>
      {footer ? (
        <div className="flex items-center justify-end gap-2 border-t border-[var(--aws-border-subtle)] bg-[var(--aws-surface-alt)] px-5 py-3">
          {footer}
        </div>
      ) : null}
    </dialog>
  );
}
