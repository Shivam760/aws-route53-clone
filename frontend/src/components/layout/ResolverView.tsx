"use client";

import Link from "next/link";
import { useState } from "react";
import { Info } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { ComingSoonPanel } from "@/components/layout/ComingSoonPanel";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { useAuth } from "@/features/auth/AuthProvider";

export function ResolverView() {
  const { availableVpcs } = useAuth();
  const [infoOpen, setInfoOpen] = useState(false);

  return (
    <div className="space-y-5">
      <div>
        <Breadcrumbs
          items={[
            { label: "Route 53", href: "/dashboard" },
            { label: "Resolver" },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h1 className="text-[22px] font-bold tracking-tight text-[var(--aws-text-primary)]">
              Route 53 Resolver
            </h1>
            <button
              type="button"
              onClick={() => setInfoOpen((prev) => !prev)}
              aria-expanded={infoOpen}
              className="cursor-pointer text-[12px] font-semibold text-[var(--aws-primary)] hover:underline"
            >
              Info
            </button>
          </div>

          <Link href="/hosted-zones">
            <Button variant="outline">Create Private hosted zone</Button>
          </Link>
        </div>

        {infoOpen ? (
          <div className="mt-2.5 flex items-start gap-2 rounded-[8px] border border-[var(--aws-primary)] bg-[var(--aws-status-info-bg)] px-4 py-2.5 text-[12px] text-[var(--aws-text-secondary)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-primary)]" aria-hidden="true" />
            <span>
              Mock VPCs seeded in SQLite are active for Private Hosted Zone associations. Inbound,
              outbound, and conditional forwarding rule endpoints are planned placeholders.
            </span>
          </div>
        ) : null}
      </div>

      {/* Live SQLite Mock VPCs */}
      <Container
        title={`VPCs (${availableVpcs.length})`}
        description="Seeded sandbox VPCs available for Private Hosted Zone associations."
        noPadding
      >
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] text-[12px] font-bold text-[var(--aws-text-secondary)]">
                <th scope="col" className="px-5 py-2.5">
                  VPC ID
                </th>
                <th scope="col" className="px-5 py-2.5">
                  Name
                </th>
                <th scope="col" className="px-5 py-2.5">
                  Region
                </th>
                <th scope="col" className="px-5 py-2.5">
                  IPv4 CIDR
                </th>
                <th scope="col" className="px-5 py-2.5">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {availableVpcs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-[var(--aws-text-muted)]">
                    No VPCs available in sandbox account.
                  </td>
                </tr>
              ) : (
                availableVpcs.map((vpc) => (
                  <tr
                    key={vpc.id}
                    className="border-b border-[var(--aws-border-subtle)] last:border-b-0 hover:bg-[var(--aws-surface-hover)]"
                  >
                    <td className="px-5 py-2.5 font-mono-tech font-medium text-[var(--aws-primary)]">
                      {vpc.id}
                    </td>
                    <td className="px-5 py-2.5 font-semibold text-[var(--aws-text-primary)]">
                      {vpc.name}
                    </td>
                    <td className="px-5 py-2.5 font-mono-tech text-[12px] text-[var(--aws-text-secondary)]">
                      {vpc.region}
                    </td>
                    <td className="px-5 py-2.5 font-mono-tech text-[12px] text-[var(--aws-text-secondary)]">
                      {vpc.cidr_block}
                    </td>
                    <td className="px-5 py-2.5">
                      <Badge tone="success">Active (Mock VPC)</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Container>

      <ComingSoonPanel
        hideHeader
        title="Resolver endpoints & rules"
        sectionLabel="Resolver"
        description="Bidirectional hybrid DNS forwarding endpoints and conditional rules."
        ctaLabel="Create endpoint"
        columns={["Endpoint / Rule name", "ID", "Direction", "VPC", "Status"]}
        emptyMessage="Inbound/Outbound Resolver endpoints are Coming Soon"
        plannedCapabilities={[
          "Inbound and outbound VPC resolver endpoints",
          "Conditional forwarding rules and DNS query logging",
        ]}
      />
    </div>
  );
}
