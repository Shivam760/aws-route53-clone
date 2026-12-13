"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  RefreshCw,
  Search,
} from "lucide-react";
import { CreateHostedZoneModal } from "@/components/hosted-zones/CreateHostedZoneModal";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Button } from "@/components/ui/Button";
import { useAuditLogs } from "@/features/dashboard/useAuditLogs";
import { useHealthChecks } from "@/features/health-checks/queries";
import { useHostedZones } from "@/features/hosted-zones/queries";
import { useBackendHealth } from "@/features/hosted-zones/useBackendHealth";
import { useTrafficPolicies } from "@/features/traffic-policies/queries";
import { ApiClientError } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import { formatUtcTimestamp } from "@/lib/formatters";
import type { HostedZone } from "@/types/hostedZone";

const DOMAIN_CHECK_RE =
  /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/i;

const NOTIFICATIONS_PAGE_SIZE = 5;

interface DashboardNotification {
  id: string;
  resourceLabel: string;
  resourceHref?: string;
  statusText: string;
  tone: "success" | "info";
  timestamp: string;
}

export function Route53Dashboard() {
  const healthQuery = useBackendHealth();
  const auditLogsQuery = useAuditLogs({ page: 1, page_size: 25 });
  const healthChecksQuery = useHealthChecks({ page: 1, page_size: 1 });
  const trafficPoliciesQuery = useTrafficPolicies({ page: 1, page_size: 1 });
  const zonesQuery = useHostedZones({
    sort_by: "created_at",
    sort_order: "desc",
    page: 1,
    page_size: 100,
  });

  const [infoOpen, setInfoOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [prefillDomain, setPrefillDomain] = useState<string | undefined>(undefined);

  const [domainInput, setDomainInput] = useState("");
  const [domainCheckError, setDomainCheckError] = useState<string | null>(null);
  const [domainCheckResult, setDomainCheckResult] = useState<{
    domain: string;
    existingZone: HostedZone | null;
  } | null>(null);

  const [notifSearch, setNotifSearch] = useState("");
  const [notifPage, setNotifPage] = useState(1);

  const allZones = zonesQuery.data?.items ?? [];
  const totalZones = zonesQuery.data?.total ?? 0;
  const totalRecords = allZones.reduce((acc, z) => acc + z.record_count, 0);

  const handleCheckDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = domainInput.trim().toLowerCase().replace(/\.+$/, "");
    setDomainCheckResult(null);

    if (!cleaned) {
      setDomainCheckError("Enter a domain name to check (e.g., example.com).");
      return;
    }
    if (cleaned.length > 255 || !DOMAIN_CHECK_RE.test(cleaned)) {
      setDomainCheckError(
        "Invalid domain format. Labels must start with a-z or 0-9, contain up to 63 chars, and include a TLD."
      );
      return;
    }

    setDomainCheckError(null);
    const match = allZones.find((z) => z.domain_name.toLowerCase() === cleaned) ?? null;
    setDomainCheckResult({ domain: cleaned, existingZone: match });
  };

  const openCreateWithDomain = (domain?: string) => {
    setPrefillDomain(domain);
    setCreateOpen(true);
  };

  // Build real SQLite-backed status & audit rows for the Notifications section
  const auditItems = auditLogsQuery.data?.items ?? [];
  const allNotifications: DashboardNotification[] = [
    ...auditItems.map((entry) => {
      const linkedZone =
        entry.resource_type === "HOSTED_ZONE"
          ? allZones.find((z) => z.id === entry.resource_id)
          : undefined;
      return {
        id: `audit-${entry.id}`,
        resourceLabel: linkedZone ? linkedZone.domain_name : entry.resource_id,
        resourceHref: linkedZone ? `/hosted-zones/${linkedZone.id}` : undefined,
        statusText: `${entry.action} · ${entry.summary}`,
        tone: "success" as const,
        timestamp: formatUtcTimestamp(entry.created_at),
      };
    }),
    ...allZones.map((zone) => ({
      id: `zone-${zone.id}`,
      resourceLabel: zone.domain_name,
      resourceHref: `/hosted-zones/${zone.id}`,
      statusText: `Hosted zone active (${zone.zone_type === "PUBLIC" ? "Public" : "Private"}) · ${zone.record_count} DNS record(s) persisted in SQLite`,
      tone: "success" as const,
      timestamp: formatUtcTimestamp(zone.updated_at),
    })),
    ...(healthQuery.data
      ? [
          {
            id: "sqlite-engine",
            resourceLabel: "SQLite control plane",
            statusText: `Connected (${healthQuery.data.database}) · Foreign keys ${healthQuery.data.foreign_keys_enabled ? "enabled" : "disabled"}`,
            tone: "info" as const,
            timestamp: "Active",
          },
        ]
      : []),
  ];

  const q = notifSearch.trim().toLowerCase();
  const filteredNotifications = q
    ? allNotifications.filter(
        (n) =>
          n.resourceLabel.toLowerCase().includes(q) || n.statusText.toLowerCase().includes(q)
      )
    : allNotifications;

  const totalNotifPages = Math.max(
    1,
    Math.ceil(filteredNotifications.length / NOTIFICATIONS_PAGE_SIZE)
  );
  const safeNotifPage = Math.min(notifPage, totalNotifPages);
  const pagedNotifications = filteredNotifications.slice(
    (safeNotifPage - 1) * NOTIFICATIONS_PAGE_SIZE,
    safeNotifPage * NOTIFICATIONS_PAGE_SIZE
  );

  return (
    <div className="space-y-5">
      <div>
        <Breadcrumbs
          items={[
            { label: "Route 53", href: "/dashboard" },
            { label: "Dashboard" },
          ]}
        />

        {/* Top Heading matching Route 53 Dashboard */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-[22px] font-bold tracking-tight text-[var(--aws-text-primary)]">
              Route 53 Dashboard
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

          <button
            type="button"
            onClick={() => openCreateWithDomain(undefined)}
            className="inline-flex h-8 cursor-pointer items-center rounded-full bg-[#ff9900] px-4 text-[13px] font-bold text-[#000716] transition-colors hover:bg-[#ec7211] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aws-primary)]"
          >
            Create hosted zone
          </button>
        </div>

        {infoOpen ? (
          <div className="mt-3 flex items-start gap-2.5 rounded-[10px] border border-[var(--aws-primary)] bg-[var(--aws-status-info-bg)] px-4 py-3 text-[13px] text-[var(--aws-text-primary)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-primary)]" aria-hidden="true" />
            <p className="text-[12px] text-[var(--aws-text-secondary)]">
              Route 53 Sandbox simulates the AWS Route 53 management console using local SQLite
              persistence. Hosted zones and DNS records persist locally across restarts without
              making real AWS API or DNS resolver calls.
            </p>
          </div>
        ) : null}
      </div>

      {/* Card 1: 4-Column Route 53 Dashboard Summary Card */}
      <section
        aria-label="Route 53 service summary"
        className="rounded-[12px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] px-6 py-6 shadow-[0_1px_2px_rgba(0,7,22,0.05)]"
      >
        <div className="grid grid-cols-1 gap-6 text-center sm:grid-cols-2 lg:grid-cols-4">
          {/* 1. DNS management */}
          <div className="flex flex-col items-center justify-start gap-2">
            <h2 className="text-[14px] font-bold text-[var(--aws-text-primary)]">
              DNS management
            </h2>
            <Link
              href="/hosted-zones"
              className="font-mono-tech mt-1 text-[34px] font-bold leading-none text-[var(--aws-primary)] underline decoration-2 underline-offset-4 hover:text-[var(--aws-primary-hover)]"
            >
              {zonesQuery.isLoading ? "…" : totalZones}
            </Link>
            <span className="text-[13px] text-[var(--aws-text-secondary)]">
              {totalZones === 1 ? "Hosted zone" : "Hosted zones"}
            </span>
          </div>

          {/* 2. Traffic management */}
          <div className="flex flex-col items-center justify-between gap-3">
            {(trafficPoliciesQuery.data?.total ?? 0) > 0 ? (
              <div className="flex flex-col items-center gap-2">
                <h2 className="text-[14px] font-bold text-[var(--aws-text-primary)]">
                  Traffic management
                </h2>
                <Link
                  href="/traffic-policies"
                  className="font-mono-tech mt-1 text-[34px] font-bold leading-none text-[var(--aws-primary)] underline decoration-2 underline-offset-4 hover:text-[var(--aws-primary-hover)]"
                >
                  {trafficPoliciesQuery.data?.total}
                </Link>
                <span className="text-[13px] text-[var(--aws-text-secondary)]">
                  {trafficPoliciesQuery.data?.total === 1 ? "Traffic policy" : "Traffic policies"}
                </span>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <h2 className="text-[14px] font-bold text-[var(--aws-text-primary)]">
                    Traffic management
                  </h2>
                  <p className="mx-auto max-w-[230px] text-[12px] leading-relaxed text-[var(--aws-text-secondary)]">
                    A visual tool that lets you easily create policies for multiple endpoints in
                    complex configurations.
                  </p>
                </div>
                <Link
                  href="/traffic-policies"
                  className="inline-flex h-8 items-center justify-center rounded-full border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] px-5 text-[13px] font-bold text-[var(--aws-text-primary)] transition-colors hover:bg-[var(--aws-surface-alt)]"
                >
                  Create policy
                </Link>
              </>
            )}
          </div>

          {/* 3. Availability monitoring */}
          <div className="flex flex-col items-center justify-between gap-3">
            {(healthChecksQuery.data?.total ?? 0) > 0 ? (
              <div className="flex flex-col items-center gap-2">
                <h2 className="text-[14px] font-bold text-[var(--aws-text-primary)]">
                  Availability monitoring
                </h2>
                <Link
                  href="/health-checks"
                  className="font-mono-tech mt-1 text-[34px] font-bold leading-none text-[var(--aws-primary)] underline decoration-2 underline-offset-4 hover:text-[var(--aws-primary-hover)]"
                >
                  {healthChecksQuery.data?.total}
                </Link>
                <span className="text-[13px] text-[var(--aws-text-secondary)]">
                  {healthChecksQuery.data?.total === 1 ? "Health check" : "Health checks"}
                </span>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <h2 className="text-[14px] font-bold text-[var(--aws-text-primary)]">
                    Availability monitoring
                  </h2>
                  <p className="mx-auto max-w-[230px] text-[12px] leading-relaxed text-[var(--aws-text-secondary)]">
                    Health checks monitor your applications and web resources, and direct DNS queries
                    to healthy resources.
                  </p>
                </div>
                <Link
                  href="/health-checks"
                  className="inline-flex h-8 items-center justify-center rounded-full border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] px-5 text-[13px] font-bold text-[var(--aws-text-primary)] transition-colors hover:bg-[var(--aws-surface-alt)]"
                >
                  Create health check
                </Link>
              </>
            )}
          </div>

          {/* 4. DNS records summary (live SQLite count matching screenshot layout) */}
          <div className="flex flex-col items-center justify-start gap-2">
            <h2 className="text-[14px] font-bold text-[var(--aws-text-primary)]">
              DNS record sets
            </h2>
            <Link
              href="/hosted-zones"
              className="font-mono-tech mt-1 text-[34px] font-bold leading-none text-[var(--aws-primary)] underline decoration-2 underline-offset-4 hover:text-[var(--aws-primary-hover)]"
            >
              {zonesQuery.isLoading ? "…" : totalRecords}
            </Link>
            <span className="text-[13px] text-[var(--aws-text-secondary)]">
              {totalRecords === 1 ? "Record" : "Records"}
            </span>
          </div>
        </div>
      </section>

      {/* Card 2: Register domain / Quick domain check */}
      <section
        id="register-domain"
        aria-label="Register domain"
        className="rounded-[12px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-5 shadow-[0_1px_2px_rgba(0,7,22,0.05)]"
      >
        <h2 className="text-[18px] font-bold text-[var(--aws-text-primary)]">Register domain</h2>
        <p className="mt-1 text-[13px] text-[var(--aws-text-secondary)]">
          Find and check a domain in your local sandbox, or{" "}
          <Link
            href="/hosted-zones"
            className="font-semibold text-[var(--aws-primary)] hover:underline"
          >
            manage existing hosted zones
          </Link>{" "}
          in Route 53.
        </p>

        <form onSubmit={handleCheckDomain} noValidate className="mt-3 space-y-2">
          <div>
            <input
              type="text"
              aria-label="Enter a domain name"
              value={domainInput}
              onChange={(e) => {
                setDomainInput(e.target.value);
                if (domainCheckError) setDomainCheckError(null);
              }}
              placeholder="Enter a domain name"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className={cn(
                "h-8 w-full rounded-[8px] border bg-[var(--aws-surface-bg)] px-3 text-[13px] text-[var(--aws-text-primary)] placeholder:italic placeholder:text-[var(--aws-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--aws-primary)]",
                domainCheckError
                  ? "border-[var(--aws-status-danger)]"
                  : "border-[var(--aws-border-input)]"
              )}
            />
            <p className="mt-1.5 text-[12px] text-[var(--aws-text-muted)]">
              Each label (each part between dots) can be up to 63 characters long and must start
              with a-z or 0-9. Maximum length: 255 characters, including dots. Valid characters:
              a-z, 0-9, and - (hyphen)
            </p>
          </div>

          {domainCheckError ? (
            <div
              role="alert"
              className="flex items-center gap-2 text-[12px] font-medium text-[var(--aws-status-danger)]"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{domainCheckError}</span>
            </div>
          ) : null}

          <div className="pt-1">
            <button
              type="submit"
              className="inline-flex h-8 cursor-pointer items-center justify-center rounded-full border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] px-5 text-[13px] font-bold text-[var(--aws-text-primary)] transition-colors hover:bg-[var(--aws-surface-alt)] focus-visible:outline-2 focus-visible:outline-[var(--aws-primary)]"
            >
              Check
            </button>
          </div>
        </form>

        {domainCheckResult ? (
          <div
            className={cn(
              "mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border px-4 py-2.5 text-[13px]",
              domainCheckResult.existingZone
                ? "border-[var(--aws-primary)] bg-[var(--aws-status-info-bg)]"
                : "border-[var(--aws-status-success)] bg-[var(--aws-status-success-bg)]"
            )}
          >
            <div className="flex items-center gap-2">
              {domainCheckResult.existingZone ? (
                <Info className="h-4 w-4 shrink-0 text-[var(--aws-primary)]" aria-hidden="true" />
              ) : (
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-[var(--aws-status-success)]"
                  aria-hidden="true"
                />
              )}
              <span>
                {domainCheckResult.existingZone ? (
                  <>
                    Hosted zone{" "}
                    <span className="font-mono-tech font-semibold">
                      {domainCheckResult.existingZone.domain_name}
                    </span>{" "}
                    already exists in SQLite ({domainCheckResult.existingZone.record_count} records).
                  </>
                ) : (
                  <>
                    <span className="font-mono-tech font-semibold">
                      {domainCheckResult.domain}
                    </span>{" "}
                    is available in Route 53 Sandbox.
                  </>
                )}
              </span>
            </div>

            {domainCheckResult.existingZone ? (
              <Link
                href={`/hosted-zones/${domainCheckResult.existingZone.id}`}
                className="inline-flex h-7 items-center rounded-full border border-[var(--aws-primary)] bg-[var(--aws-surface-bg)] px-3.5 text-[12px] font-bold text-[var(--aws-primary)] hover:bg-[var(--aws-surface-hover)]"
              >
                Open hosted zone
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openCreateWithDomain(domainCheckResult.domain)}
                className="inline-flex h-7 cursor-pointer items-center rounded-full bg-[#ff9900] px-3.5 text-[12px] font-bold text-[#000716] hover:bg-[#ec7211]"
              >
                Create hosted zone
              </button>
            )}
          </div>
        ) : null}
      </section>

      {/* Card 3: Notifications / Resource Status Table */}
      <section
        id="notifications"
        aria-label="Notifications"
        className="overflow-hidden rounded-[12px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] shadow-[0_1px_2px_rgba(0,7,22,0.05)]"
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[18px] font-bold text-[var(--aws-text-primary)]">Notifications</h2>
            <span className="font-mono-tech text-[16px] font-normal text-[var(--aws-text-muted)]">
              {filteredNotifications.length}
            </span>
          </div>

          <button
            type="button"
            aria-label="Refresh notifications"
            onClick={() => {
              void zonesQuery.refetch();
              void auditLogsQuery.refetch();
              void healthQuery.refetch();
            }}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] text-[var(--aws-text-primary)] hover:bg-[var(--aws-surface-alt)]"
          >
            <RefreshCw
              className={cn(
                "h-4 w-4",
                (zonesQuery.isFetching || auditLogsQuery.isFetching) && "animate-spin"
              )}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Search + inline compact pagination bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3">
          <div className="relative w-full max-w-lg">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--aws-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Find notifications"
              value={notifSearch}
              onChange={(e) => {
                setNotifSearch(e.target.value);
                setNotifPage(1);
              }}
              placeholder="Find notifications"
              className="h-8 w-full rounded-[8px] border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] pr-3 pl-8 text-[13px] text-[var(--aws-text-primary)] placeholder:italic placeholder:text-[var(--aws-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--aws-primary)]"
            />
          </div>

          <nav aria-label="Notifications pagination" className="flex items-center gap-1 text-[13px]">
            <button
              type="button"
              aria-label="Previous notifications page"
              disabled={safeNotifPage <= 1}
              onClick={() => setNotifPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[var(--aws-text-secondary)] hover:bg-[var(--aws-surface-alt)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            {Array.from({ length: totalNotifPages }, (_, idx) => idx + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                aria-current={pageNum === safeNotifPage ? "page" : undefined}
                onClick={() => setNotifPage(pageNum)}
                className={cn(
                  "font-mono-tech inline-flex h-7 min-w-7 cursor-pointer items-center justify-center rounded px-1.5 text-[12px]",
                  pageNum === safeNotifPage
                    ? "font-bold text-[var(--aws-text-primary)] underline underline-offset-4"
                    : "text-[var(--aws-text-secondary)] hover:bg-[var(--aws-surface-alt)]"
                )}
              >
                {pageNum}
              </button>
            ))}
            <button
              type="button"
              aria-label="Next notifications page"
              disabled={safeNotifPage >= totalNotifPages}
              onClick={() => setNotifPage((p) => Math.min(totalNotifPages, p + 1))}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[var(--aws-text-secondary)] hover:bg-[var(--aws-surface-alt)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </nav>
        </div>

        {/* Notifications table */}
        <div className="w-full overflow-x-auto border-t border-[var(--aws-border-subtle)]">
          {zonesQuery.isError ? (
            <div role="alert" className="flex items-center justify-between gap-3 px-5 py-4 text-[13px]">
              <div className="flex items-center gap-2 text-[var(--aws-status-danger)]">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {zonesQuery.error instanceof ApiClientError
                    ? zonesQuery.error.message
                    : "Unable to load hosted zones."}
                </span>
              </div>
              <Button variant="normal" size="sm" onClick={() => void zonesQuery.refetch()}>
                Retry
              </Button>
            </div>
          ) : (
            <table className="w-full min-w-[540px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] text-[12px] font-bold text-[var(--aws-text-secondary)]">
                  <th scope="col" className="px-5 py-2.5">
                    Resource
                  </th>
                  <th scope="col" className="border-l border-[var(--aws-border-subtle)] px-5 py-2.5">
                    Status
                  </th>
                  <th
                    scope="col"
                    className="border-l border-[var(--aws-border-subtle)] px-5 py-2.5 text-right"
                  >
                    Updated
                  </th>
                </tr>
              </thead>
              <tbody>
                {zonesQuery.isLoading ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-6 text-center text-[var(--aws-text-muted)]">
                      Loading notifications…
                    </td>
                  </tr>
                ) : pagedNotifications.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-6 text-center text-[var(--aws-text-muted)]">
                      No matching notifications.
                    </td>
                  </tr>
                ) : (
                  pagedNotifications.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-[var(--aws-border-subtle)] last:border-b-0 hover:bg-[var(--aws-surface-hover)]"
                    >
                      <td className="px-5 py-2.5 font-mono-tech font-medium text-[var(--aws-text-primary)]">
                        {item.resourceHref ? (
                          <Link
                            href={item.resourceHref}
                            className="text-[var(--aws-primary)] hover:underline"
                          >
                            {item.resourceLabel}
                          </Link>
                        ) : (
                          item.resourceLabel
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-[var(--aws-text-secondary)]">
                        <span className="inline-flex items-center gap-2">
                          {item.tone === "success" ? (
                            <CheckCircle2
                              className="h-4 w-4 shrink-0 text-[var(--aws-status-success)]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Info
                              className="h-4 w-4 shrink-0 text-[var(--aws-primary)]"
                              aria-hidden="true"
                            />
                          )}
                          <span>{item.statusText}</span>
                        </span>
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono-tech text-[12px] whitespace-nowrap text-[var(--aws-text-muted)]">
                        {item.timestamp}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <CreateHostedZoneModal
        open={createOpen}
        initialDomainName={prefillDomain}
        onClose={() => {
          setCreateOpen(false);
          setPrefillDomain(undefined);
        }}
      />
    </div>
  );
}
