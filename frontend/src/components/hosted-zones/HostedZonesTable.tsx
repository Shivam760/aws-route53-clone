"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { CreateHostedZoneModal } from "@/components/hosted-zones/CreateHostedZoneModal";
import { DeleteHostedZoneModal } from "@/components/hosted-zones/DeleteHostedZoneModal";
import { EditHostedZoneModal } from "@/components/hosted-zones/EditHostedZoneModal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { CopyButton } from "@/components/ui/CopyButton";
import { DataTable, type SortDirection, type TableColumn } from "@/components/ui/DataTable";
import { FilterBar } from "@/components/ui/FilterBar";
import { Pagination } from "@/components/ui/Pagination";
import { useHostedZones, type HostedZonesQueryParams } from "@/features/hosted-zones/queries";
import { ApiClientError } from "@/lib/apiClient";
import { formatUtcTimestamp } from "@/lib/formatters";
import type { HostedZone, ZoneType } from "@/types/hostedZone";

export function HostedZonesTable() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlSearch = searchParams.get("search") ?? "";
  const urlType = (searchParams.get("zone_type") as ZoneType | null) ?? "";
  const urlSortBy =
    (searchParams.get("sort_by") as HostedZonesQueryParams["sort_by"]) ?? "created_at";
  const urlSortOrder = (searchParams.get("sort_order") as SortDirection | null) ?? "desc";
  const urlPage = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);
  const urlPageSize = Number(searchParams.get("page_size") ?? "25") || 25;

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<HostedZone | null>(null);
  const [deletingZone, setDeletingZone] = useState<HostedZone | null>(null);

  useEffect(() => {
    const onCreateShortcut = () => setCreateOpen(true);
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
    router.replace(qs ? `/hosted-zones?${qs}` : "/hosted-zones");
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

  const { data, isLoading, isFetching, isError, error, refetch } = useHostedZones({
    search: urlSearch,
    zone_type: urlType,
    sort_by: urlSortBy,
    sort_order: urlSortOrder,
    page: urlPage,
    page_size: urlPageSize,
  });

  const rows = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.total_pages ?? 1;

  const selectedZone =
    selectedIds.length === 1 ? rows.find((z) => z.id === selectedIds[0]) ?? null : null;

  const handleSortChange = (columnKey: string) => {
    const validKey = columnKey as HostedZonesQueryParams["sort_by"];
    const nextOrder: SortDirection =
      urlSortBy === validKey && urlSortOrder === "asc" ? "desc" : "asc";
    updateQueryParams({ sort_by: validKey, sort_order: nextOrder, page: 1 });
  };

  const columns: TableColumn<HostedZone>[] = [
    {
      key: "domain_name",
      header: "Hosted zone name",
      sortable: true,
      render: (zone) => (
        <Link
          href={`/hosted-zones/${zone.id}`}
          className="font-mono-tech inline-flex items-center whitespace-nowrap font-semibold text-[var(--aws-primary)] underline underline-offset-2 hover:text-[var(--aws-primary-hover)]"
        >
          {zone.domain_name}
        </Link>
      ),
    },
    {
      key: "zone_type",
      header: "Type",
      sortable: true,
      render: (zone) => (
        <div className="flex flex-col gap-0.5">
          <div>
            <Badge tone={zone.zone_type === "PUBLIC" ? "success" : "info"}>
              {zone.zone_type === "PUBLIC" ? "Public" : "Private"}
            </Badge>
          </div>
          {zone.vpc ? (
            <span className="font-mono-tech text-[11px] text-[var(--aws-text-muted)]">
              {zone.vpc.id} ({zone.vpc.region})
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "created_by",
      header: "Created by",
      render: () => <span className="text-[var(--aws-text-secondary)]">Route 53</span>,
    },
    {
      key: "record_count",
      header: "Record count",
      sortable: true,
      align: "right",
      render: (zone) => zone.record_count,
    },
    {
      key: "id",
      header: "Hosted zone ID",
      render: (zone) => (
        <div className="flex items-center gap-2">
          <span className="font-mono-tech text-[12px]">{zone.id}</span>
          <CopyButton value={zone.id} label={`Copy zone ID ${zone.id}`} />
        </div>
      ),
    },
    {
      key: "comment",
      header: "Description",
      render: (zone) => (
        <span className="line-clamp-2 max-w-[160px] text-[var(--aws-text-secondary)]">
          {zone.comment || "—"}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      sortable: true,
      render: (zone) => (
        <span className="text-[12px] whitespace-nowrap text-[var(--aws-text-secondary)]">
          {formatUtcTimestamp(zone.created_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (zone) => (
        <div className="flex items-center gap-1.5">
          <Button variant="link" size="sm" onClick={() => setEditingZone(zone)}>
            Edit
          </Button>
          <Button
            variant="link"
            size="sm"
            className="text-[var(--aws-status-danger)]"
            onClick={() => setDeletingZone(zone)}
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
          { label: "Hosted zones" },
        ]}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[var(--aws-text-primary)]">Hosted zones</h1>
          <p className="mt-0.5 text-[13px] text-[var(--aws-text-secondary)]">
            A hosted zone is a container for records that define how Route 53 routes traffic for a
            domain.
          </p>
        </div>
      </div>

      <Container
        title={`Hosted zones (${total})`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refetch()}
              aria-label="Refresh hosted zones"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] text-[var(--aws-text-primary)] hover:bg-[var(--aws-surface-alt)]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </button>
            <Button
              variant="outline"
              size="md"
              disabled={!selectedZone}
              onClick={() => selectedZone && router.push(`/hosted-zones/${selectedZone.id}`)}
            >
              View details
            </Button>
            <Button
              variant="outline"
              size="md"
              disabled={!selectedZone}
              onClick={() => selectedZone && setEditingZone(selectedZone)}
            >
              Edit
            </Button>
            <Button
              variant="outline"
              size="md"
              disabled={!selectedZone}
              onClick={() => selectedZone && setDeletingZone(selectedZone)}
            >
              Delete
            </Button>
            <Button variant="aws" size="md" onClick={() => setCreateOpen(true)}>
              Create hosted zone
            </Button>
          </div>
        }
        noPadding
      >
        <FilterBar
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Filter hosted zones by property or value"
          filterLabel="Filter by zone type"
          filterValue={urlType}
          onFilterChange={(val) => updateQueryParams({ zone_type: val || undefined, page: 1 })}
          filterOptions={[
            { value: "", label: "All zone types" },
            { value: "PUBLIC", label: "Public" },
            { value: "PRIVATE", label: "Private" },
          ]}
          tokens={
            urlType
              ? [
                  {
                    key: "zone_type",
                    label: `Type = ${urlType === "PUBLIC" ? "Public" : "Private"}`,
                    onRemove: () => updateQueryParams({ zone_type: undefined, page: 1 }),
                  },
                ]
              : []
          }
          onClearAll={() => {
            setSearchInput("");
            updateQueryParams({ search: undefined, zone_type: undefined, page: 1 });
          }}
          totalCount={total}
          rightSlot={
            <div className="flex items-center gap-1 text-[12px] text-[var(--aws-text-secondary)]">
              <button
                type="button"
                aria-label="Previous hosted zones page"
                disabled={urlPage <= 1}
                onClick={() => updateQueryParams({ page: urlPage - 1 })}
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded hover:bg-[var(--aws-surface-alt)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="font-mono-tech px-1 font-bold text-[var(--aws-text-primary)]">
                {urlPage}
              </span>
              <button
                type="button"
                aria-label="Next hosted zones page"
                disabled={urlPage >= Math.max(1, totalPages)}
                onClick={() => updateQueryParams({ page: urlPage + 1 })}
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded hover:bg-[var(--aws-surface-alt)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          }
        />

        {isError ? (
          <div role="alert" className="flex items-center justify-between gap-3 p-6 text-[13px]">
            <div className="flex items-center gap-2 text-[var(--aws-status-danger)]">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {error instanceof ApiClientError
                  ? error.message
                  : "Unable to load hosted zones from backend API."}
              </span>
            </div>
            <Button variant="normal" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        ) : (
          <DataTable
            caption="Hosted zones inventory"
            columns={columns}
            rows={rows}
            getRowId={(z) => z.id}
            selectedIds={selectedIds}
            selectionMode="single"
            onToggleRow={(id) => setSelectedIds([id])}
            sortBy={urlSortBy}
            sortOrder={urlSortOrder}
            onSortChange={handleSortChange}
            minWidthClass="min-w-full"
            onRowClick={(zone) => router.push(`/hosted-zones/${zone.id}`)}
            loading={isLoading}
            emptyState={
              hasActiveFilters ? (
                <div className="flex flex-col items-center gap-2">
                  <p className="font-semibold text-[var(--aws-text-primary)]">
                    No matching hosted zones
                  </p>
                  <p className="text-[12px]">
                    Adjust your search query or clear active filters.
                  </p>
                  <Button
                    variant="normal"
                    size="sm"
                    onClick={() => {
                      setSearchInput("");
                      updateQueryParams({ search: undefined, zone_type: undefined, page: 1 });
                    }}
                  >
                    Clear filters
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <p className="font-semibold text-[var(--aws-text-primary)]">No hosted zones</p>
                  <p className="text-[12px]">
                    Create a hosted zone to begin managing DNS records.
                  </p>
                  <Button variant="aws" size="sm" onClick={() => setCreateOpen(true)}>
                    Create hosted zone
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

      <CreateHostedZoneModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <EditHostedZoneModal zone={editingZone} onClose={() => setEditingZone(null)} />
      <DeleteHostedZoneModal
        zone={deletingZone}
        onClose={() => {
          setDeletingZone(null);
          setSelectedIds([]);
        }}
      />
    </div>
  );
}
