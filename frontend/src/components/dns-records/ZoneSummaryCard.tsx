"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { formatUtcTimestamp } from "@/lib/formatters";
import type { HostedZone } from "@/types/hostedZone";

export function ZoneSummaryCard({
  zone,
  onEditZone,
  onDeleteZone,
}: {
  zone: HostedZone;
  onEditZone: () => void;
  onDeleteZone: () => void;
}) {
  const [expanded, setExpanded] = useState(true);

  return (
    <section className="mb-5 rounded-[8px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] shadow-[0_1px_2px_rgba(0,7,22,0.05)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--aws-border-subtle)] px-5 py-3">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="flex cursor-pointer items-center gap-2 text-[15px] font-bold text-[var(--aws-text-primary)] hover:text-[var(--aws-primary)]"
        >
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-[var(--aws-text-secondary)]" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4 text-[var(--aws-text-secondary)]" aria-hidden="true" />
          )}
          <span>Hosted zone details</span>
        </button>

        <div className="flex items-center gap-2">
          <Button variant="normal" size="sm" onClick={onEditZone}>
            Edit hosted zone
          </Button>
          <Button variant="normal" size="sm" onClick={onDeleteZone}>
            Delete zone
          </Button>
        </div>
      </div>

      {expanded ? (
        <div className="grid gap-6 p-5 lg:grid-cols-3">
          <dl className="space-y-3 text-[13px]">
            <div>
              <dt className="text-[12px] font-medium text-[var(--aws-text-muted)]">
                Hosted zone name
              </dt>
              <dd className="font-mono-tech mt-0.5 font-semibold text-[var(--aws-text-primary)]">
                {zone.domain_name}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] font-medium text-[var(--aws-text-muted)]">Type</dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2">
                <Badge tone={zone.zone_type === "PUBLIC" ? "success" : "info"}>
                  {zone.zone_type === "PUBLIC" ? "Public hosted zone" : "Private hosted zone"}
                </Badge>
                {zone.vpc ? (
                  <span className="font-mono-tech text-[12px] text-[var(--aws-text-secondary)]">
                    {zone.vpc.id} ({zone.vpc.region})
                  </span>
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] font-medium text-[var(--aws-text-muted)]">
                Record count
              </dt>
              <dd className="font-mono-tech mt-0.5 font-semibold">{zone.record_count}</dd>
            </div>
          </dl>

          <dl className="space-y-3 text-[13px]">
            <div>
              <dt className="text-[12px] font-medium text-[var(--aws-text-muted)]">
                Hosted zone ID
              </dt>
              <dd className="mt-0.5 flex items-center gap-2">
                <span className="font-mono-tech text-[13px]">{zone.id}</span>
                <CopyButton value={zone.id} label={`Copy zone ID ${zone.id}`} />
              </dd>
            </div>
            <div>
              <dt className="text-[12px] font-medium text-[var(--aws-text-muted)]">Description</dt>
              <dd className="mt-0.5 text-[var(--aws-text-secondary)]">
                {zone.comment || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] font-medium text-[var(--aws-text-muted)]">Created</dt>
              <dd className="mt-0.5 text-[12px] text-[var(--aws-text-secondary)]">
                {formatUtcTimestamp(zone.created_at)}
              </dd>
            </div>
          </dl>

          <div className="text-[13px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[var(--aws-text-muted)]">
                Name servers
              </span>
              <CopyButton value={zone.name_servers.join("\n")} label="Copy all name servers" />
            </div>
            <ul className="mt-1.5 space-y-1">
              {zone.name_servers.map((ns) => (
                <li key={ns} className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[12px] text-[var(--aws-text-primary)]">
                    {ns}
                  </span>
                  <CopyButton value={ns} label={`Copy nameserver ${ns}`} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </section>
  );
}
