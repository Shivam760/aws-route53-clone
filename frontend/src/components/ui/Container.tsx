import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface ContainerProps {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  noPadding?: boolean;
}

export function Container({
  title,
  description,
  actions,
  children,
  className,
  noPadding = false,
}: ContainerProps) {
  return (
    <section
      className={cn(
        "min-w-0 overflow-hidden rounded-[8px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] shadow-[0_1px_2px_rgba(0,7,22,0.05)]",
        className
      )}
    >
      {title || actions || description ? (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--aws-border-subtle)] px-5 py-3.5">
          <div className="min-w-0">
            {title ? (
              <h2 className="text-[16px] font-bold leading-snug text-[var(--aws-text-primary)]">
                {title}
              </h2>
            ) : null}
            {description ? (
              <p className="mt-0.5 text-[13px] text-[var(--aws-text-secondary)]">
                {description}
              </p>
            ) : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </header>
      ) : null}
      <div className={noPadding ? "" : "p-5"}>{children}</div>
    </section>
  );
}
