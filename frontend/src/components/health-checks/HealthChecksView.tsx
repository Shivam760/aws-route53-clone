"use client";

import { useState } from "react";
import { AlertCircle, Info, RefreshCw } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { FilterBar } from "@/components/ui/FilterBar";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import {
  useCreateHealthCheck,
  useDeleteHealthCheck,
  useHealthChecks,
  useUpdateHealthCheck,
  type HealthCheckItem,
  type HealthProtocol,
  type HealthStatus,
} from "@/features/health-checks/queries";
import { useFlashbar } from "@/hooks/useFlashbar";
import { ApiClientError } from "@/lib/apiClient";
import { formatUtcTimestamp } from "@/lib/formatters";

export function HealthChecksView() {
  const { pushMessage } = useFlashbar();
  const [infoOpen, setInfoOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [protocolFilter, setProtocolFilter] = useState<HealthProtocol | "">("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [protocol, setProtocol] = useState<HealthProtocol>("HTTPS");
  const [target, setTarget] = useState("");
  const [port, setPort] = useState("443");
  const [resourcePath, setResourcePath] = useState("/health");
  const [interval, setInterval] = useState<"10" | "30">("30");
  const [threshold, setThreshold] = useState("3");
  const [initialStatus, setInitialStatus] = useState<HealthStatus>("HEALTHY");
  const [formError, setFormError] = useState<string | null>(null);

  const checksQuery = useHealthChecks({
    search,
    protocol: protocolFilter,
    page,
    page_size: pageSize,
  });
  const createMutation = useCreateHealthCheck();
  const updateMutation = useUpdateHealthCheck();
  const deleteMutation = useDeleteHealthCheck();

  const rows = checksQuery.data?.items ?? [];
  const total = checksQuery.data?.total ?? 0;
  const totalPages = checksQuery.data?.total_pages ?? 1;
  const selectedCheck =
    selectedIds.length === 1 ? rows.find((item) => item.id === selectedIds[0]) ?? null : null;

  const resetCreateForm = () => {
    setName("");
    setProtocol("HTTPS");
    setTarget("");
    setPort("443");
    setResourcePath("/health");
    setInterval("30");
    setThreshold("3");
    setInitialStatus("HEALTHY");
    setFormError(null);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const portNum = Number(port);
    const threshNum = Number(threshold);
    if (!name.trim() || !target.trim()) {
      setFormError("Name and target endpoint are required.");
      return;
    }
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      setFormError("Port must be an integer between 1 and 65535.");
      return;
    }
    if (!Number.isInteger(threshNum) || threshNum < 1 || threshNum > 10) {
      setFormError("Failure threshold must be between 1 and 10.");
      return;
    }

    setFormError(null);
    createMutation.mutate(
      {
        name: name.trim(),
        protocol,
        target: target.trim(),
        port: portNum,
        resource_path: protocol === "TCP" ? null : resourcePath.trim() || null,
        request_interval: Number(interval) as 10 | 30,
        failure_threshold: threshNum,
        status: initialStatus,
      },
      {
        onSuccess: (created) => {
          pushMessage({
            type: "success",
            header: `Health check "${created.name}" created`,
            content: `Simulated ${created.protocol} monitor saved in SQLite.`,
          });
          resetCreateForm();
          setCreateOpen(false);
        },
        onError: (err) => {
          setFormError(err instanceof ApiClientError ? err.message : "Failed to create check.");
        },
      }
    );
  };

  const handleToggleStatus = (item: HealthCheckItem) => {
    const nextStatus: HealthStatus = item.status === "HEALTHY" ? "UNHEALTHY" : "HEALTHY";
    updateMutation.mutate(
      { id: item.id, payload: { status: nextStatus } },
      {
        onSuccess: (updated) => {
          pushMessage({
            type: updated.status === "HEALTHY" ? "success" : "info",
            header: `Simulated status updated to ${updated.status}`,
            content: `Health check "${updated.name}" updated in SQLite.`,
          });
        },
      }
    );
  };

  const handleDelete = (item: HealthCheckItem) => {
    deleteMutation.mutate(item.id, {
      onSuccess: () => {
        setSelectedIds([]);
        pushMessage({
          type: "success",
          header: `Deleted health check "${item.name}"`,
          content: "Removed from SQLite.",
        });
      },
    });
  };

  const columns: TableColumn<HealthCheckItem>[] = [
    {
      key: "name",
      header: "Name",
      render: (item) => (
        <div>
          <div className="font-semibold text-[var(--aws-text-primary)]">{item.name}</div>
          <div className="font-mono-tech text-[11px] text-[var(--aws-text-muted)]">{item.id}</div>
        </div>
      ),
    },
    {
      key: "protocol",
      header: "Protocol",
      render: (item) => (
        <Badge tone="neutral" monospace>
          {item.protocol}
        </Badge>
      ),
    },
    {
      key: "target",
      header: "Target endpoint",
      render: (item) => (
        <span className="font-mono-tech text-[12px] text-[var(--aws-text-primary)]">
          {item.target}:{item.port}
          {item.resource_path ? item.resource_path : ""}
        </span>
      ),
    },
    {
      key: "interval",
      header: "Interval / Threshold",
      render: (item) => (
        <span className="font-mono-tech text-[12px] text-[var(--aws-text-secondary)]">
          {item.request_interval}s · {item.failure_threshold} fail(s)
        </span>
      ),
    },
    {
      key: "status",
      header: "Simulated status",
      render: (item) => (
        <Badge tone={item.status === "HEALTHY" ? "success" : "danger"}>
          {item.status === "HEALTHY" ? "Healthy" : "Unhealthy"}
        </Badge>
      ),
    },
    {
      key: "updated_at",
      header: "Updated",
      render: (item) => (
        <span className="text-[12px] whitespace-nowrap text-[var(--aws-text-muted)]">
          {formatUtcTimestamp(item.updated_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (item) => (
        <div className="flex items-center gap-1.5">
          <Button variant="link" size="sm" onClick={() => handleToggleStatus(item)}>
            Toggle
          </Button>
          <Button
            variant="link"
            size="sm"
            className="text-[var(--aws-status-danger)]"
            onClick={() => handleDelete(item)}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <Breadcrumbs
          items={[
            { label: "Route 53", href: "/dashboard" },
            { label: "Health checks" },
          ]}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-[22px] font-bold tracking-tight text-[var(--aws-text-primary)]">
              Health checks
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
        </div>

        {infoOpen ? (
          <div className="mt-2.5 flex items-start gap-2 rounded-[8px] border border-[var(--aws-primary)] bg-[var(--aws-status-info-bg)] px-4 py-2.5 text-[12px] text-[var(--aws-text-secondary)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-primary)]" aria-hidden="true" />
            <span>
              Simulated Route 53 endpoint monitors persisted in SQLite. Status changes are
              simulated locally without executing live HTTP, HTTPS, or TCP network probes.
            </span>
          </div>
        ) : null}
      </div>

      <Container
        title={`Health checks (${total})`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void checksQuery.refetch()}
              aria-label="Refresh health checks"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] text-[var(--aws-text-primary)] hover:bg-[var(--aws-surface-alt)]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${checksQuery.isFetching ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </button>
            <Button
              variant="outline"
              disabled={!selectedCheck}
              onClick={() => selectedCheck && handleToggleStatus(selectedCheck)}
            >
              Toggle status
            </Button>
            <Button
              variant="outline"
              disabled={!selectedCheck}
              onClick={() => selectedCheck && handleDelete(selectedCheck)}
            >
              Delete
            </Button>
            <Button variant="aws" onClick={() => setCreateOpen(true)}>
              Create health check
            </Button>
          </div>
        }
        noPadding
      >
        <FilterBar
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Filter health checks by name or target"
          filterLabel="Filter by protocol"
          filterValue={protocolFilter}
          onFilterChange={(val) => {
            setProtocolFilter(val as HealthProtocol | "");
            setPage(1);
          }}
          filterOptions={[
            { value: "", label: "All protocols" },
            { value: "HTTPS", label: "HTTPS" },
            { value: "HTTP", label: "HTTP" },
            { value: "TCP", label: "TCP" },
          ]}
          totalCount={total}
        />

        <DataTable
          caption="Health checks"
          columns={columns}
          rows={rows}
          getRowId={(r) => r.id}
          selectedIds={selectedIds}
          selectionMode="single"
          onToggleRow={(id) => setSelectedIds([id])}
          loading={checksQuery.isLoading}
          emptyState={
            <div className="flex flex-col items-center gap-2">
              <p className="font-semibold text-[var(--aws-text-primary)]">
                No health checks configured
              </p>
              <p className="text-[12px] text-[var(--aws-text-muted)]">
                Create a simulated endpoint health monitor stored in SQLite.
              </p>
              <Button variant="aws" size="sm" onClick={() => setCreateOpen(true)}>
                Create health check
              </Button>
            </div>
          }
        />

        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          totalPages={totalPages}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </Container>

      <Modal
        open={createOpen}
        title="Create health check"
        onClose={() => {
          resetCreateForm();
          setCreateOpen(false);
        }}
        footer={
          <>
            <Button
              variant="normal"
              onClick={() => {
                resetCreateForm();
                setCreateOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-health-check-form"
              variant="aws"
              loading={createMutation.isPending}
            >
              Create health check
            </Button>
          </>
        }
      >
        <form id="create-health-check-form" onSubmit={handleCreate} className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-[6px] border border-[var(--aws-status-danger)] bg-[var(--aws-status-danger-bg)] px-3 py-2 text-[12px] text-[var(--aws-status-danger)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <Input
            label="Name"
            placeholder="api-primary-https"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Protocol"
              value={protocol}
              onChange={(e) => {
                const next = e.target.value as HealthProtocol;
                setProtocol(next);
                setPort(next === "HTTPS" ? "443" : "80");
              }}
              options={[
                { value: "HTTPS", label: "HTTPS" },
                { value: "HTTP", label: "HTTP" },
                { value: "TCP", label: "TCP" },
              ]}
            />
            <Input
              label="Port"
              type="number"
              min={1}
              max={65535}
              value={port}
              onChange={(e) => setPort(e.target.value)}
              monospace
              required
            />
            <Select
              label="Initial simulated status"
              value={initialStatus}
              onChange={(e) => setInitialStatus(e.target.value as HealthStatus)}
              options={[
                { value: "HEALTHY", label: "Healthy" },
                { value: "UNHEALTHY", label: "Unhealthy" },
              ]}
            />
          </div>

          <Input
            label="Domain name or IP address"
            placeholder="api.acme-cloud.io"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            monospace
            required
          />

          {protocol !== "TCP" ? (
            <Input
              label="Resource path"
              placeholder="/health"
              value={resourcePath}
              onChange={(e) => setResourcePath(e.target.value)}
              monospace
            />
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Request interval"
              value={interval}
              onChange={(e) => setInterval(e.target.value as "10" | "30")}
              options={[
                { value: "30", label: "Standard (30 seconds)" },
                { value: "10", label: "Fast (10 seconds)" },
              ]}
            />
            <Input
              label="Failure threshold"
              type="number"
              min={1}
              max={10}
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              monospace
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
