"use client";

import { useId, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/cn";

export type SortDirection = "asc" | "desc";

export interface TableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: "left" | "right";
  widthClass?: string;
  render: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  caption: string;
  columns: TableColumn<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  selectedIds?: string[];
  selectionMode?: "multiple" | "single";
  onToggleRow?: (id: string) => void;
  onToggleAll?: (checked: boolean) => void;
  sortBy?: string;
  sortOrder?: SortDirection;
  onSortChange?: (columnKey: string) => void;
  loading?: boolean;
  emptyState?: ReactNode;
  onRowClick?: (row: T) => void;
  minWidthClass?: string;
}

export function DataTable<T>({
  caption,
  columns,
  rows,
  getRowId,
  selectedIds = [],
  selectionMode = "multiple",
  onToggleRow,
  onToggleAll,
  sortBy,
  sortOrder = "asc",
  onSortChange,
  loading = false,
  emptyState,
  onRowClick,
  minWidthClass = "min-w-[680px]",
}: DataTableProps<T>) {
  const captionId = useId();
  const selectable =
    selectionMode === "single" ? Boolean(onToggleRow) : Boolean(onToggleRow && onToggleAll);
  const allSelected =
    selectionMode === "multiple" &&
    selectable &&
    rows.length > 0 &&
    rows.every((row) => selectedIds.includes(getRowId(row)));

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className="w-full max-w-full overflow-x-auto focus-visible:outline-2 focus-visible:outline-[var(--aws-primary)]"
    >
      <table className={cn("w-full border-collapse text-left text-[13px]", minWidthClass)}>
        <caption id={captionId} className="visually-hidden">
          {caption}
        </caption>
        <thead>
          <tr className="border-b border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] text-[var(--aws-text-secondary)]">
            {selectable ? (
              <th scope="col" className="w-10 px-3 py-2.5">
                {selectionMode === "multiple" ? (
                  <input
                    type="checkbox"
                    aria-label="Select all rows on current page"
                    checked={allSelected}
                    onChange={(e) => onToggleAll?.(e.target.checked)}
                    className="h-4 w-4 cursor-pointer accent-[var(--aws-primary)]"
                  />
                ) : (
                  <span className="visually-hidden">Select row</span>
                )}
              </th>
            ) : null}
            {columns.map((col) => {
              const isSorted = sortBy === col.key;
              const ariaSort = isSorted
                ? sortOrder === "asc"
                  ? "ascending"
                  : "descending"
                : undefined;

              return (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={ariaSort}
                  className={cn(
                    "font-bold whitespace-nowrap",
                    col.sortable && onSortChange ? "p-0" : "px-3 py-2.5",
                    col.align === "right" && "text-right",
                    col.widthClass
                  )}
                >
                  {col.sortable && onSortChange ? (
                    <button
                      type="button"
                      onClick={() => onSortChange(col.key)}
                      className={cn(
                        "flex w-full items-center gap-1.5 px-3 py-2.5 font-bold text-[var(--aws-text-secondary)] hover:text-[var(--aws-text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--aws-primary)]",
                        col.align === "right" && "justify-end"
                      )}
                    >
                      <span>{col.header}</span>
                      <span className="visually-hidden"> (sortable)</span>
                      {isSorted ? (
                        sortOrder === "asc" ? (
                          <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td
                colSpan={columns.length + (selectable ? 1 : 0)}
                className="px-4 py-8 text-center text-[var(--aws-text-muted)]"
              >
                Loading resources…
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length + (selectable ? 1 : 0)}
                className="px-4 py-10 text-center text-[var(--aws-text-muted)]"
              >
                {emptyState ?? "No matching resources found."}
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const rowId = getRowId(row);
              const isSelected = selectedIds.includes(rowId);

              return (
                <tr
                  key={rowId}
                  onClick={(e) => {
                    if (!onRowClick) return;
                    const target = e.target as HTMLElement | null;
                    if (target?.closest("a, button, input, select, textarea, label")) return;
                    onRowClick(row);
                  }}
                  className={cn(
                    "border-b border-[var(--aws-border-subtle)] transition-colors hover:bg-[var(--aws-surface-hover)]",
                    onRowClick && "cursor-pointer",
                    isSelected && "bg-[var(--aws-status-info-bg)]"
                  )}
                >
                  {selectable ? (
                    <td className="px-3 py-2.5 align-top">
                      <input
                        type={selectionMode === "single" ? "radio" : "checkbox"}
                        name={selectionMode === "single" ? `${captionId}-row-select` : undefined}
                        aria-label={`Select row ${rowId}`}
                        checked={isSelected}
                        onChange={() => onToggleRow?.(rowId)}
                        className="mt-0.5 h-4 w-4 cursor-pointer accent-[var(--aws-primary)]"
                      />
                    </td>
                  ) : null}
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "px-3 py-2.5 align-top text-[var(--aws-text-primary)]",
                        col.align === "right" && "text-right font-mono-tech"
                      )}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
