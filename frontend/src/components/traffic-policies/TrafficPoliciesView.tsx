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
  useCreateTrafficPolicy,
  useDeleteTrafficPolicy,
  useTrafficPolicies,
  useUpdateTrafficPolicy,
  type RoutingStrategy,
  type TrafficPolicyItem,
} from "@/features/traffic-policies/queries";
import { useFlashbar } from "@/hooks/useFlashbar";
import { ApiClientError } from "@/lib/apiClient";
import { formatUtcTimestamp } from "@/lib/formatters";

function buildPolicyTemplate(strategy: RoutingStrategy): string {
  return JSON.stringify(
    {
      AWSPolicyFormatVersion: "2015-10-01",
      RecordType: "A",
      StartRule: "root_rule",
      Endpoints: {
        primary: { Type: "value", Value: "192.0.2.10" },
        secondary: { Type: "value", Value: "192.0.2.20" },
      },
      Rules: {
        root_rule: {
          RuleType: strategy.toLowerCase(),
          Items: [
            { EndpointReference: "primary", Weight: 80 },
            { EndpointReference: "secondary", Weight: 20 },
          ],
        },
      },
    },
    null,
    2
  );
}

export function TrafficPoliciesView() {
  const { pushMessage } = useFlashbar();
  const [infoOpen, setInfoOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [strategyFilter, setStrategyFilter] = useState<RoutingStrategy | "">("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<TrafficPolicyItem | null>(null);
  const [name, setName] = useState("");
  const [strategy, setStrategy] = useState<RoutingStrategy>("WEIGHTED");
  const [comment, setComment] = useState("");
  const [documentJson, setDocumentJson] = useState(() => buildPolicyTemplate("WEIGHTED"));
  const [formError, setFormError] = useState<string | null>(null);

  const policiesQuery = useTrafficPolicies({
    search,
    routing_strategy: strategyFilter,
    page,
    page_size: pageSize,
  });
  const createMutation = useCreateTrafficPolicy();
  const updateMutation = useUpdateTrafficPolicy();
  const deleteMutation = useDeleteTrafficPolicy();

  const rows = policiesQuery.data?.items ?? [];
  const total = policiesQuery.data?.total ?? 0;
  const totalPages = policiesQuery.data?.total_pages ?? 1;
  const selectedPolicy =
    selectedIds.length === 1 ? rows.find((item) => item.id === selectedIds[0]) ?? null : null;

  const openCreateModal = () => {
    setEditingPolicy(null);
    setName("");
    setStrategy("WEIGHTED");
    setComment("");
    setDocumentJson(buildPolicyTemplate("WEIGHTED"));
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: TrafficPolicyItem) => {
    setEditingPolicy(item);
    setName(item.name);
    setStrategy(item.routing_strategy);
    setComment(item.comment ?? "");
    setDocumentJson(item.document_json);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError("Policy name is required.");
      return;
    }
    try {
      const parsed: unknown = JSON.parse(documentJson);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        setFormError("Policy document must be a JSON object.");
        return;
      }
    } catch {
      setFormError("Policy document contains invalid JSON syntax.");
      return;
    }

    setFormError(null);
    if (editingPolicy) {
      updateMutation.mutate(
        {
          id: editingPolicy.id,
          payload: {
            name: name.trim(),
            routing_strategy: strategy,
            document_json: documentJson,
            comment: comment.trim() || null,
          },
        },
        {
          onSuccess: (updated) => {
            pushMessage({
              type: "success",
              header: `Updated traffic policy "${updated.name}" (v${updated.version})`,
              content: "Saved new policy version in SQLite.",
            });
            setModalOpen(false);
          },
          onError: (err) => {
            setFormError(err instanceof ApiClientError ? err.message : "Failed to update policy.");
          },
        }
      );
      return;
    }

    createMutation.mutate(
      {
        name: name.trim(),
        routing_strategy: strategy,
        document_json: documentJson,
        comment: comment.trim() || null,
      },
      {
        onSuccess: (created) => {
          pushMessage({
            type: "success",
            header: `Created traffic policy "${created.name}"`,
            content: `${created.routing_strategy} policy (v1) saved in SQLite.`,
          });
          setModalOpen(false);
        },
        onError: (err) => {
          setFormError(err instanceof ApiClientError ? err.message : "Failed to create policy.");
        },
      }
    );
  };

  const handleDelete = (item: TrafficPolicyItem) => {
    deleteMutation.mutate(item.id, {
      onSuccess: () => {
        setSelectedIds([]);
        pushMessage({
          type: "success",
          header: `Deleted traffic policy "${item.name}"`,
          content: "Removed from SQLite.",
        });
      },
    });
  };

  const columns: TableColumn<TrafficPolicyItem>[] = [
    {
      key: "name",
      header: "Policy name",
      render: (item) => (
        <div>
          <button
            type="button"
            onClick={() => openEditModal(item)}
            className="cursor-pointer font-semibold text-[var(--aws-primary)] underline underline-offset-2 hover:text-[var(--aws-primary-hover)]"
          >
            {item.name}
          </button>
          <div className="font-mono-tech text-[11px] text-[var(--aws-text-muted)]">{item.id}</div>
        </div>
      ),
    },
    {
      key: "routing_strategy",
      header: "Routing strategy",
      render: (item) => (
        <Badge tone="info" monospace>
          {item.routing_strategy}
        </Badge>
      ),
    },
    {
      key: "version",
      header: "Latest version",
      align: "right",
      render: (item) => <span className="font-mono-tech">v{item.version}</span>,
    },
    {
      key: "comment",
      header: "Comment",
      render: (item) => (
        <span className="line-clamp-2 max-w-xs text-[var(--aws-text-secondary)]">
          {item.comment || "—"}
        </span>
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
          <Button variant="link" size="sm" onClick={() => openEditModal(item)}>
            Edit JSON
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
            { label: "Traffic policies" },
          ]}
        />
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[22px] font-bold tracking-tight text-[var(--aws-text-primary)]">
            Traffic policies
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

        {infoOpen ? (
          <div className="mt-2.5 flex items-start gap-2 rounded-[8px] border border-[var(--aws-primary)] bg-[var(--aws-status-info-bg)] px-4 py-2.5 text-[12px] text-[var(--aws-text-secondary)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-primary)]" aria-hidden="true" />
            <span>
              Create and version AWS-style Route 53 JSON traffic policy documents in SQLite. Updating
              a policy document automatically increments its version number.
            </span>
          </div>
        ) : null}
      </div>

      <Container
        title={`Traffic policies (${total})`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void policiesQuery.refetch()}
              aria-label="Refresh traffic policies"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] text-[var(--aws-text-primary)] hover:bg-[var(--aws-surface-alt)]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${policiesQuery.isFetching ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </button>
            <Button
              variant="outline"
              disabled={!selectedPolicy}
              onClick={() => selectedPolicy && openEditModal(selectedPolicy)}
            >
              Edit policy
            </Button>
            <Button
              variant="outline"
              disabled={!selectedPolicy}
              onClick={() => selectedPolicy && handleDelete(selectedPolicy)}
            >
              Delete
            </Button>
            <Button variant="aws" onClick={openCreateModal}>
              Create traffic policy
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
          searchPlaceholder="Filter traffic policies by name or comment"
          filterLabel="Filter by routing strategy"
          filterValue={strategyFilter}
          onFilterChange={(val) => {
            setStrategyFilter(val as RoutingStrategy | "");
            setPage(1);
          }}
          filterOptions={[
            { value: "", label: "All strategies" },
            { value: "WEIGHTED", label: "Weighted" },
            { value: "LATENCY", label: "Latency" },
            { value: "FAILOVER", label: "Failover" },
            { value: "GEOLOCATION", label: "Geolocation" },
            { value: "SIMPLE", label: "Simple" },
          ]}
          totalCount={total}
        />

        <DataTable
          caption="Traffic policies"
          columns={columns}
          rows={rows}
          getRowId={(r) => r.id}
          selectedIds={selectedIds}
          selectionMode="single"
          onToggleRow={(id) => setSelectedIds([id])}
          loading={policiesQuery.isLoading}
          emptyState={
            <div className="flex flex-col items-center gap-2">
              <p className="font-semibold text-[var(--aws-text-primary)]">
                No traffic policies created
              </p>
              <p className="text-[12px] text-[var(--aws-text-muted)]">
                Create a versioned JSON routing policy document persisted in SQLite.
              </p>
              <Button variant="aws" size="sm" onClick={openCreateModal}>
                Create traffic policy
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
        open={modalOpen}
        size="lg"
        title={editingPolicy ? `Edit traffic policy (v${editingPolicy.version})` : "Create traffic policy"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="normal" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="traffic-policy-form"
              variant="aws"
              loading={createMutation.isPending || updateMutation.isPending}
            >
              {editingPolicy ? "Save new version" : "Create traffic policy"}
            </Button>
          </>
        }
      >
        <form id="traffic-policy-form" onSubmit={handleSubmit} className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-[6px] border border-[var(--aws-status-danger)] bg-[var(--aws-status-danger-bg)] px-3 py-2 text-[12px] text-[var(--aws-status-danger)]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Policy name"
              placeholder="edge-weighted-routing"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Select
              label="Routing strategy"
              value={strategy}
              onChange={(e) => {
                const next = e.target.value as RoutingStrategy;
                setStrategy(next);
                if (!editingPolicy) {
                  setDocumentJson(buildPolicyTemplate(next));
                }
              }}
              options={[
                { value: "WEIGHTED", label: "Weighted" },
                { value: "LATENCY", label: "Latency" },
                { value: "FAILOVER", label: "Failover" },
                { value: "GEOLOCATION", label: "Geolocation" },
                { value: "SIMPLE", label: "Simple" },
              ]}
            />
          </div>

          <Input
            label="Version description / Comment"
            placeholder="Primary / secondary endpoint distribution"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />

          <div className="flex flex-col gap-1">
            <label
              htmlFor="policy-document-json"
              className="text-[13px] font-semibold text-[var(--aws-text-primary)]"
            >
              Policy document (JSON)
            </label>
            <textarea
              id="policy-document-json"
              rows={11}
              value={documentJson}
              onChange={(e) => setDocumentJson(e.target.value)}
              spellCheck={false}
              className="font-mono-tech w-full rounded-[6px] border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] p-3 text-[12px] text-[var(--aws-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--aws-primary)]"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
