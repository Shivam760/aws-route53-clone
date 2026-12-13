"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, Download, RefreshCw, Upload } from "lucide-react";
import {
  BulkDeleteRecordsModal,
  BulkEditTtlModal,
} from "@/components/dns-records/BulkRecordsModals";
import { DeleteRecordModal } from "@/components/dns-records/DeleteRecordModal";
import { ImportBindModal } from "@/components/dns-records/ImportBindModal";
import { RecordFormDrawer } from "@/components/dns-records/RecordFormDrawer";
import { ZoneSummaryCard } from "@/components/dns-records/ZoneSummaryCard";
import { DeleteHostedZoneModal } from "@/components/hosted-zones/DeleteHostedZoneModal";
import { EditHostedZoneModal } from "@/components/hosted-zones/EditHostedZoneModal";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { DataTable, type SortDirection, type TableColumn } from "@/components/ui/DataTable";
import { FilterBar } from "@/components/ui/FilterBar";
import { Pagination } from "@/components/ui/Pagination";
import {
  downloadZoneExport,
  useDnsRecords,
  type DnsRecordsQueryParams,
} from "@/features/dns-records/queries";
import { useHostedZone } from "@/features/hosted-zones/queries";
import { useFlashbar } from "@/hooks/useFlashbar";
import { ApiClientError } from "@/lib/apiClient";
import { formatTtl, formatUtcTimestamp } from "@/lib/formatters";
import {
  SUPPORTED_RECORD_TYPES,
  type DnsRecord,
  type DnsRecordType,
} from "@/types/dnsRecord";
import type { HostedZone } from "@/types/hostedZone";

const TYPE_TONE: Record<DnsRecordType, BadgeTone> = {
  A: "info",
  AAAA: "info",
  CNAME: "success",
  TXT: "neutral",
  MX: "warning",
  NS: "neutral",
  PTR: "neutral",
  SRV: "warning",
  CAA: "danger",
};

export function RecordsTable({ zoneId }: { zoneId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { pushMessage } = useFlashbar();

  const urlSearch = searchParams.get("search") ?? "";
  const urlType = (searchParams.get("record_type") as DnsRecordType | null) ?? "";
  const urlSortBy = (searchParams.get("sort_by") as DnsRecordsQueryParams["sort_by"]) ?? "name";
  const urlSortOrder = (searchParams.get("sort_order") as SortDirection | null) ?? "asc";
  const urlPage = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const urlPageSize = Number(searchParams.get("page_size") ?? "25") || 25;

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DnsRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<DnsRecord | null>(null);
  const [editingZone, setEditingZone] = useState<HostedZone | null>(null);
  const [deletingZone, setDeletingZone] = useState<HostedZone | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [bulkDeleteRecords, setBulkDeleteRecords] = useState<DnsRecord[]>([]);
  const [bulkTtlRecords, setBulkTtlRecords] = useState<DnsRecord[]>([]);

  useEffect(() => {
    const onCreateShortcut = () => {
      setEditingRecord(null);
      setDrawerOpen(true);
    };
    window.addEventListener("r53:create", onCreateShortcut);
    return () => window.removeEventListener("r53:create", onCreateShortcut);
  }, []);

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  const updateQueryParams = (updates: Record<string, string | number | undefined>) => {
    const next = new URLSearchParams(
      typeof window !== "undefined" ? window.location.search : searchParams.toString()
    );
    for (const [key, val] of Object.entries(updates)) {
      if (val === undefined || val === "") {
        next.delete(key);
      } else {
        next.set(key, String(val));
      }
    }
    const qs = next.toString();
    router.replace(qs ? `/hosted-zones/${zoneId}?${qs}` : `/hosted-zones/${zoneId}`);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput !== urlSearch) {
        updateQueryParams({ search: searchInput || undefined, page: 1 });
      }
    }, 250);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput, urlSearch]);

  const zoneQuery = useHostedZone(zoneId);
  const recordsQuery = useDnsRecords(zoneId, {
    search: urlSearch,
    record_type: urlType,
    sort_by: urlSortBy,
    sort_order: urlSortOrder,
    page: urlPage,
    page_size: urlPageSize,
  });

  if (zoneQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-7 w-64 rounded bg-[var(--aws-border-subtle)]" />
        <div className="rounded-[8px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-6">
          <div className="mb-3 h-5 w-40 rounded bg-[var(--aws-border-subtle)]" />
          <div className="grid gap-4 md:grid-cols-3">
            <div className="h-20 rounded bg-[var(--aws-surface-alt)]" />
            <div className="h-20 rounded bg-[var(--aws-surface-alt)]" />
            <div className="h-20 rounded bg-[var(--aws-surface-alt)]" />
          </div>
        </div>
        <div className="rounded-[8px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-6 text-[13px] text-[var(--aws-text-muted)]">
          Loading hosted zone details…
        </div>
      </div>
    );
  }

  if (zoneQuery.isError || !zoneQuery.data) {
    return (
      <div>
        <Breadcrumbs
          items={[
            { label: "Route 53", href: "/hosted-zones" },
            { label: "Hosted zones", href: "/hosted-zones" },
            { label: zoneId },
          ]}
        />
        <Container title="Unable to load hosted zone">
          <div className="flex flex-wrap items-center justify-between gap-3 text-[13px]">
            <div className="flex items-center gap-2 text-[var(--aws-status-danger)]">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {zoneQuery.error instanceof ApiClientError
                  ? zoneQuery.error.message
                  : "Hosted zone could not be loaded."}
              </span>
            </div>
            <Link
              href="/hosted-zones"
              className="text-[13px] font-semibold text-[var(--aws-primary)] hover:underline"
            >
              Return to Hosted zones
            </Link>
          </div>
        </Container>
      </div>
    );
  }

  const zone = zoneQuery.data;
  const rows = recordsQuery.data?.items ?? [];
  const total = recordsQuery.data?.total ?? 0;
  const totalPages = recordsQuery.data?.total_pages ?? 1;

  const selectedRecords = rows.filter((r) => selectedIds.includes(r.id));
  const selectedRecord = selectedRecords.length === 1 ? selectedRecords[0] ?? null : null;

  const handleExport = async (format: "json" | "bind") => {
    try {
      await downloadZoneExport(zone.id, zone.domain_name, format);
      pushMessage({
        type: "success",
        header: `Exported "${zone.domain_name}" as ${format.toUpperCase()}`,
      });
    } catch {
      pushMessage({
        type: "error",
        header: "Export failed",
        content: "Unable to download hosted zone export.",
      });
    }
  };

  const handleSortChange = (columnKey: string) => {
    const validKey = columnKey as DnsRecordsQueryParams["sort_by"];
    const nextOrder: SortDirection =
      urlSortBy === validKey && urlSortOrder === "asc" ? "desc" : "asc";
    updateQueryParams({ sort_by: validKey, sort_order: nextOrder, page: 1 });
  };

  const columns: TableColumn<DnsRecord>[] = [
    {
      key: "name",
      header: "Record name",
      sortable: true,
      render: (rec) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono-tech font-semibold text-[var(--aws-text-primary)]">
            {rec.name}
          </span>
          {rec.name === zone.domain_name ? <Badge tone="neutral">Apex</Badge> : null}
        </div>
      ),
    },
    {
      key: "record_type",
      header: "Type",
      sortable: true,
      render: (rec) => (
        <Badge tone={TYPE_TONE[rec.record_type]} monospace>
          {rec.record_type}
        </Badge>
      ),
    },
    {
      key: "routing_policy",
      header: "Routing policy",
      render: () => <span className="text-[var(--aws-text-secondary)]">Simple</span>,
    },
    {
      key: "values",
      header: "Value / Route traffic to",
      render: (rec) => (
        <ul className="font-mono-tech space-y-1 text-[12px] text-[var(--aws-text-primary)]">
          {rec.values.map((val, idx) => {
            if (rec.record_type === "MX") {
              const parts = val.trim().split(/\s+/);
              if (parts.length >= 2) {
                return (
                  <li key={idx} className="flex flex-wrap items-center gap-1.5 break-words">
                    <span className="rounded border border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--aws-text-secondary)]">
                      PRI {parts[0]}
                    </span>
                    <span>{parts.slice(1).join(" ")}</span>
                  </li>
                );
              }
            }
            if (rec.record_type === "SRV") {
              const parts = val.trim().split(/\s+/);
              if (parts.length >= 4) {
                return (
                  <li key={idx} className="flex flex-wrap items-center gap-1.5 break-words">
                    <span className="rounded border border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--aws-text-secondary)]">
                      P:{parts[0]} W:{parts[1]} :{parts[2]}
                    </span>
                    <span>{parts.slice(3).join(" ")}</span>
                  </li>
                );
              }
            }
            return (
              <li key={idx} className="break-words">
                {val}
              </li>
            );
          })}
        </ul>
      ),
    },
    {
      key: "ttl",
      header: "TTL",
      sortable: true,
      align: "right",
      render: (rec) => (
        <span className="whitespace-nowrap text-[12px] text-[var(--aws-text-secondary)]">
          {formatTtl(rec.ttl)}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Details",
      sortable: true,
      render: (rec) => (
        <div className="flex flex-col gap-0.5 text-[11px] text-[var(--aws-text-muted)]">
          {rec.is_system_default ? (
            <div>
              <Badge tone="warning">System default</Badge>
            </div>
          ) : null}
          <span className="whitespace-nowrap">Updated {formatUtcTimestamp(rec.updated_at)}</span>
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (rec) => (
        <div className="flex items-center gap-1.5">
          <Button
            variant="link"
            size="sm"
            onClick={() => {
              setEditingRecord(rec);
              setDrawerOpen(true);
            }}
          >
            Edit
          </Button>
          <Button
            variant="link"
            size="sm"
            className="text-[var(--aws-status-danger)]"
            onClick={() => setDeletingRecord(rec)}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const hasActiveFilters = Boolean(urlSearch || urlType);

  return (
    <div>
      <Breadcrumbs
        items={[
          { label: "Route 53", href: "/hosted-zones" },
          { label: "Hosted zones", href: "/hosted-zones" },
          { label: zone.domain_name },
        ]}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-mono-tech text-[22px] font-bold text-[var(--aws-text-primary)]">
            {zone.domain_name}
          </h1>
          <Badge tone={zone.zone_type === "PUBLIC" ? "success" : "info"}>
            {zone.zone_type === "PUBLIC" ? "Public hosted zone" : "Private hosted zone"}
          </Badge>
        </div>
        <Button
          variant="aws"
          onClick={() => router.push(`/hosted-zones/${zoneId}/create-record`)}
        >
          Create record
        </Button>
      </div>

      <ZoneSummaryCard
        zone={zone}
        onEditZone={() => setEditingZone(zone)}
        onDeleteZone={() => setDeletingZone(zone)}
      />

      <Container
        title={`Records (${total})`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="normal"
              size="sm"
              onClick={() => void recordsQuery.refetch()}
              aria-label="Refresh DNS records"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${recordsQuery.isFetching ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
            <Button variant="normal" size="sm" onClick={() => setImportOpen(true)}>
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Import BIND</span>
            </Button>
            <Button variant="normal" size="sm" onClick={() => void handleExport("json")}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export JSON</span>
            </Button>
            <Button variant="normal" size="sm" onClick={() => void handleExport("bind")}>
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export BIND</span>
            </Button>
            {selectedRecords.length > 0 ? (
              <>
                <Button
                  variant="normal"
                  size="sm"
                  onClick={() => setBulkTtlRecords(selectedRecords)}
                >
                  Bulk TTL ({selectedRecords.length})
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setBulkDeleteRecords(selectedRecords)}
                >
                  Bulk delete ({selectedRecords.length})
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="normal"
                  size="sm"
                  disabled={!selectedRecord}
                  onClick={() => {
                    if (selectedRecord) {
                      setEditingRecord(selectedRecord);
                      setDrawerOpen(true);
                    }
                  }}
                >
                  Edit record
                </Button>
                <Button
                  variant="normal"
                  size="sm"
                  disabled={!selectedRecord}
                  onClick={() => selectedRecord && setDeletingRecord(selectedRecord)}
                >
                  Delete record
                </Button>
              </>
            )}
            <Button
              variant="aws"
              size="sm"
              onClick={() => router.push(`/hosted-zones/${zoneId}/create-record`)}
            >
              Create record
            </Button>
          </div>
        }
        noPadding
      >
        <FilterBar
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Find records by name, type, or value"
          filterLabel="Filter by record type"
          filterValue={urlType}
          onFilterChange={(val) => updateQueryParams({ record_type: val || undefined, page: 1 })}
          filterOptions={[
            { value: "", label: "All record types" },
            ...SUPPORTED_RECORD_TYPES.map((t) => ({ value: t, label: t })),
          ]}
          tokens={
            urlType
              ? [
                  {
                    key: "record_type",
                    label: `Type = ${urlType}`,
                    onRemove: () => updateQueryParams({ record_type: undefined, page: 1 }),
                  },
                ]
              : []
          }
          onClearAll={() => {
            setSearchInput("");
            updateQueryParams({ search: undefined, record_type: undefined, page: 1 });
          }}
          totalCount={total}
        />

        {recordsQuery.isError ? (
          <div role="alert" className="flex items-center justify-between gap-3 p-6 text-[13px]">
            <div className="flex items-center gap-2 text-[var(--aws-status-danger)]">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {recordsQuery.error instanceof ApiClientError
                  ? recordsQuery.error.message
                  : "Failed to load DNS records."}
              </span>
            </div>
            <Button variant="normal" size="sm" onClick={() => void recordsQuery.refetch()}>
              Retry
            </Button>
          </div>
        ) : (
          <DataTable
            caption={`DNS records for ${zone.domain_name}`}
            columns={columns}
            rows={rows}
            getRowId={(r) => r.id}
            selectedIds={selectedIds}
            onToggleRow={(id) =>
              setSelectedIds((prev) =>
                prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
              )
            }
            onToggleAll={(checked) => setSelectedIds(checked ? rows.map((r) => r.id) : [])}
            sortBy={urlSortBy}
            sortOrder={urlSortOrder}
            onSortChange={handleSortChange}
            loading={recordsQuery.isLoading}
            emptyState={
              hasActiveFilters ? (
                <div className="flex flex-col items-center gap-2">
                  <p className="font-semibold text-[var(--aws-text-primary)]">
                    No matching DNS records
                  </p>
                  <p className="text-[12px]">
                    Adjust your search term or clear active record type filters.
                  </p>
                  <Button
                    variant="normal"
                    size="sm"
                    onClick={() => {
                      setSearchInput("");
                      updateQueryParams({ search: undefined, record_type: undefined, page: 1 });
                    }}
                  >
                    Clear filters
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <p className="font-semibold text-[var(--aws-text-primary)]">No DNS records</p>
                  <p className="text-[12px]">Create your first record in {zone.domain_name}.</p>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setEditingRecord(null);
                      setDrawerOpen(true);
                    }}
                  >
                    Create record
                  </Button>
                </div>
              )
            }
          />
        )}

        <Pagination
          page={urlPage}
          pageSize={urlPageSize}
          total={total}
          totalPages={totalPages}
          onPageChange={(nextPage) => updateQueryParams({ page: nextPage })}
          onPageSizeChange={(nextSize) => updateQueryParams({ page_size: nextSize, page: 1 })}
        />
      </Container>

      <RecordFormDrawer
        open={drawerOpen}
        zoneId={zone.id}
        zoneDomain={zone.domain_name}
        editingRecord={editingRecord}
        onClose={() => {
          setDrawerOpen(false);
          setEditingRecord(null);
        }}
      />

      <DeleteRecordModal
        zoneId={zone.id}
        record={deletingRecord}
        onClose={() => {
          setDeletingRecord(null);
          setSelectedIds([]);
        }}
      />

      <EditHostedZoneModal zone={editingZone} onClose={() => setEditingZone(null)} />
      <DeleteHostedZoneModal
        zone={deletingZone}
        onClose={() => setDeletingZone(null)}
        onDeleted={() => router.push("/hosted-zones")}
      />

      <ImportBindModal
        open={importOpen}
        zoneId={zone.id}
        zoneDomain={zone.domain_name}
        onClose={() => setImportOpen(false)}
      />

      <BulkDeleteRecordsModal
        zoneId={zone.id}
        records={bulkDeleteRecords}
        onClose={() => setBulkDeleteRecords([])}
        onCompleted={() => setSelectedIds([])}
      />

      <BulkEditTtlModal
        zoneId={zone.id}
        records={bulkTtlRecords}
        onClose={() => setBulkTtlRecords([])}
        onCompleted={() => setSelectedIds([])}
      />
    </div>
  );
}
