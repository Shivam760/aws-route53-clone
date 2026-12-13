import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "aws" | "normal" | "outline" | "danger" | "link";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingText?: string;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--aws-primary)] text-white border border-transparent hover:bg-[var(--aws-primary-hover)] active:brightness-90 disabled:opacity-50",
  aws: "bg-[#ff9900] text-[#000716] font-bold border border-transparent hover:bg-[#ec7211] active:brightness-95 disabled:opacity-50",
  normal:
    "bg-[var(--aws-surface-bg)] text-[var(--aws-primary)] border border-[var(--aws-primary)] hover:bg-[var(--aws-surface-hover)] active:brightness-95 disabled:opacity-50",
  outline:
    "bg-[var(--aws-surface-bg)] text-[var(--aws-text-primary)] font-bold border border-[var(--aws-border-input)] hover:bg-[var(--aws-surface-alt)] active:brightness-95 disabled:opacity-50",
  danger:
    "bg-[var(--aws-status-danger)] text-white border border-transparent hover:opacity-90 active:brightness-90 disabled:opacity-50",
  link: "bg-transparent text-[var(--aws-primary)] border border-transparent hover:underline px-2",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-7 px-3 text-[13px]",
  md: "h-8 px-4 text-[13px]",
  lg: "h-10 px-5 text-[14px]",
};

export function Button({
  variant = "normal",
  size = "md",
  loading = false,
  loadingText = "Working…",
  disabled,
  type = "button",
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-[20px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aws-primary)] whitespace-nowrap",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>{loadingText}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
