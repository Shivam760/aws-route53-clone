"use client";

import type { ReactNode } from "react";
import { Search, X } from "lucide-react";
import { Select, type SelectOption } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";

export interface FilterToken {
  key: string;
  label: string;
  onRemove: () => void;
}

export interface FilterBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filterLabel?: string;
  filterValue?: string;
  filterOptions?: SelectOption[];
  onFilterChange?: (value: string) => void;
  tokens?: FilterToken[];
  onClearAll?: () => void;
  totalCount?: number;
  rightSlot?: ReactNode;
}

export function FilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Find resources",
  filterLabel,
  filterValue,
  filterOptions,
  onFilterChange,
  tokens = [],
  onClearAll,
  totalCount,
  rightSlot,
}: FilterBarProps) {
  return (
    <search className="flex flex-col gap-2 border-b border-[var(--aws-border-subtle)] px-5 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[260px] flex-1">
          <Search
            className="pointer-events-none absolute top-2 left-2.5 h-4 w-4 text-[var(--aws-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label={searchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="h-8 w-full rounded-[6px] border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] pr-3 pl-8 text-[13px] text-[var(--aws-text-primary)] placeholder:text-[var(--aws-text-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--aws-primary)]"
          />
        </div>
        {filterOptions && onFilterChange ? (
          <div className="w-48">
            <Select
              aria-label={filterLabel ?? "Filter"}
              value={filterValue ?? ""}
              options={filterOptions}
              onChange={(e) => onFilterChange(e.target.value)}
            />
          </div>
        ) : null}
        {typeof totalCount === "number" ? (
          <span className="font-mono-tech text-[12px] text-[var(--aws-text-muted)]">
            {totalCount} {totalCount === 1 ? "match" : "matches"}
          </span>
        ) : null}
        {rightSlot ? <div className="ml-auto flex items-center">{rightSlot}</div> : null}
      </div>

      {tokens.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {tokens.map((token) => (
            <span
              key={token.key}
              className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--aws-primary)]/40 bg-[var(--aws-status-info-bg)] px-2 py-0.5 text-[12px] text-[var(--aws-text-primary)]"
            >
              <span>{token.label}</span>
              <button
                type="button"
                aria-label={`Remove filter ${token.label}`}
                onClick={token.onRemove}
                className="cursor-pointer rounded p-0.5 text-[var(--aws-text-secondary)] hover:text-[var(--aws-text-primary)]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
          {onClearAll ? (
            <Button variant="link" size="sm" onClick={onClearAll}>
              Clear filters
            </Button>
          ) : null}
        </div>
      ) : null}
    </search>
  );
}
