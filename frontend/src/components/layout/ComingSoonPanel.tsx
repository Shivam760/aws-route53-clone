"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Info, Search } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export interface ComingSoonPanelProps {
  title: string;
  sectionLabel: string;
  description: string;
  plannedCapabilities: string[];
  ctaLabel?: string;
  columns?: string[];
  emptyMessage?: string;
  hideHeader?: boolean;
}

export function ComingSoonPanel({
  title,
  sectionLabel,
  description,
  plannedCapabilities,
  ctaLabel = "Create",
  columns = ["Name", "ID", "Type", "Status"],
  emptyMessage = "No resources to display.",
  hideHeader = false,
}: ComingSoonPanelProps) {
  const [infoOpen, setInfoOpen] = useState(false);

  return (
    <div className="space-y-4">
      {!hideHeader ? (
        <div>
          <Breadcrumbs
            items={[
              { label: "Route 53", href: "/dashboard" },
              { label: sectionLabel },
            ]}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h1 className="text-[22px] font-bold tracking-tight text-[var(--aws-text-primary)]">
                {title}
              </h1>
              <button
                type="button"
                onClick={() => setInfoOpen((prev) => !prev)}
                aria-expanded={infoOpen}
                className="cursor-pointer text-[12px] font-semibold text-[var(--aws-primary)] hover:underline"
              >
                Info
              </button>
              <Badge tone="info">Coming Soon</Badge>
            </div>

            <Link href="/hosted-zones">
              <Button variant="outline">Go to Hosted zones</Button>
            </Link>
          </div>

          {infoOpen ? (
            <div className="mt-2.5 flex items-start gap-2 rounded-[8px] border border-[var(--aws-primary)] bg-[var(--aws-status-info-bg)] px-4 py-2.5 text-[12px] text-[var(--aws-text-secondary)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-primary)]" aria-hidden="true" />
              <span>{description}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      <section className="overflow-hidden rounded-[12px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] shadow-[0_1px_2px_rgba(0,7,22,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-2">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[18px] font-bold text-[var(--aws-text-primary)]">
              {title} <span className="font-normal text-[var(--aws-text-muted)]">(0)</span>
            </h2>
            <Badge tone="neutral">Planned</Badge>
          </div>

          <Button
            variant="aws"
            size="md"
            disabled
            title="Coming Soon in Route 53 Sandbox"
          >
            {ctaLabel}
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3">
          <div className="relative w-full max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--aws-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              disabled
              aria-label={`Search ${title}`}
              placeholder={`Filter ${title.toLowerCase()} by name`}
              className="h-8 w-full cursor-not-allowed rounded-[8px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] pr-3 pl-8 text-[13px] text-[var(--aws-text-muted)] placeholder:italic"
            />
          </div>

          <div className="flex items-center gap-1 text-[12px] text-[var(--aws-text-muted)]">
            <ChevronLeft className="h-4 w-4 opacity-40" aria-hidden="true" />
            <span className="font-mono-tech px-1 font-bold">1</span>
            <ChevronRight className="h-4 w-4 opacity-40" aria-hidden="true" />
          </div>
        </div>

        <div className="w-full overflow-x-auto border-t border-[var(--aws-border-subtle)]">
          <table className="w-full min-w-[540px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] text-[12px] font-bold text-[var(--aws-text-secondary)]">
                {columns.map((col, idx) => (
                  <th
                    key={col}
                    scope="col"
                    className={
                      idx > 0
                        ? "border-l border-[var(--aws-border-subtle)] px-5 py-2.5"
                        : "px-5 py-2.5"
                    }
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={columns.length} className="px-6 py-8 text-center">
                  <p className="text-[14px] font-bold text-[var(--aws-text-primary)]">
                    {emptyMessage}
                  </p>
                  <p className="mx-auto mt-1 max-w-xl text-[12px] text-[var(--aws-text-secondary)]">
                    {description}
                  </p>
                  <ul className="mx-auto mt-3 inline-flex flex-col items-start gap-1 text-left text-[12px] text-[var(--aws-text-muted)]">
                    {plannedCapabilities.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-[var(--aws-primary)]"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4">
                    <Link href="/hosted-zones">
                      <Button variant="outline" size="sm">
                        Manage active Hosted zones
                      </Button>
                    </Link>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
