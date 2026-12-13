import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  monospace?: boolean;
  inputSize?: "sm" | "md";
  startAdornment?: ReactNode;
  endAdornment?: ReactNode;
}

export function Input({
  label,
  hint,
  error,
  monospace = false,
  inputSize = "sm",
  startAdornment,
  endAdornment,
  id,
  className,
  required,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1">
      {label ? (
        <label
          htmlFor={inputId}
          className="text-[13px] font-semibold text-[var(--aws-text-primary)]"
        >
          {label}
          {required ? (
            <span aria-hidden="true" className="ml-1 text-[var(--aws-status-danger)]">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      <div className="relative flex items-center">
        {startAdornment ? (
          <div className="pointer-events-none absolute left-3 flex items-center text-[var(--aws-text-muted)]">
            {startAdornment}
          </div>
        ) : null}
        <input
          id={inputId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "w-full rounded-[6px] border bg-[var(--aws-surface-bg)] px-3 text-[13px] text-[var(--aws-text-primary)] placeholder:text-[var(--aws-text-muted)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--aws-primary)] disabled:cursor-not-allowed disabled:opacity-60",
            inputSize === "md" ? "h-10" : "h-8",
            startAdornment ? "pl-9" : undefined,
            endAdornment ? "pr-10" : undefined,
            error
              ? "border-[var(--aws-status-danger)]"
              : "border-[var(--aws-border-input)] hover:border-[var(--aws-text-primary)]",
            monospace && "font-mono-tech",
            className
          )}
          {...props}
        />
        {endAdornment ? (
          <div className="absolute right-1.5 flex items-center">{endAdornment}</div>
        ) : null}
      </div>
      {hint && !error ? (
        <p id={hintId} className="text-[12px] text-[var(--aws-text-muted)]">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="text-[12px] font-medium text-[var(--aws-status-danger)]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
