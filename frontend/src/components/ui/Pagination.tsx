"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { cn } from "@/lib/cn";

export interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
}

const PAGE_SIZE_OPTIONS = [
  { value: "10", label: "10 rows" },
  { value: "25", label: "25 rows" },
  { value: "50", label: "50 rows" },
  { value: "100", label: "100 rows" },
];

function buildPageNumbers(current: number, totalPages: number): Array<number | "..."> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | "..."> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(totalPages - 1, current + 1);

  if (left > 2) pages.push("...");
  for (let p = left; p <= right; p += 1) {
    pages.push(p);
  }
  if (right < totalPages - 1) pages.push("...");
  pages.push(totalPages);
  return pages;
}

export function Pagination({
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  const pageNumbers = buildPageNumbers(page, safeTotalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--aws-border-subtle)] px-5 py-2.5 text-[13px] text-[var(--aws-text-secondary)]">
      <div className="flex items-center gap-3">
        <span className="font-mono-tech text-[12px]">
          Showing {start}–{end} of {total}
        </span>
        {onPageSizeChange ? (
          <div className="w-28">
            <Select
              aria-label="Rows per page"
              value={String(pageSize)}
              options={PAGE_SIZE_OPTIONS}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
            />
          </div>
        ) : null}
      </div>

      <nav aria-label="Table pagination" className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] text-[var(--aws-text-primary)] hover:bg-[var(--aws-surface-alt)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        {pageNumbers.map((item, idx) =>
          item === "..." ? (
            <span key={`ellipsis-${idx}`} className="px-1.5 text-[12px] text-[var(--aws-text-muted)]">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              aria-label={`Page ${item}`}
              aria-current={item === page ? "page" : undefined}
              onClick={() => onPageChange(item)}
              className={cn(
                "font-mono-tech inline-flex h-7 min-w-7 cursor-pointer items-center justify-center rounded border px-1.5 text-[12px] transition-colors",
                item === page
                  ? "border-[var(--aws-primary)] bg-[var(--aws-primary)] font-bold text-white"
                  : "border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] text-[var(--aws-text-primary)] hover:bg-[var(--aws-surface-alt)]"
              )}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          aria-label="Next page"
          disabled={page >= safeTotalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] text-[var(--aws-text-primary)] hover:bg-[var(--aws-surface-alt)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
