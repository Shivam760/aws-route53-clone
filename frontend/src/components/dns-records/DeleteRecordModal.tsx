"use client";

import { useEffect, useState } from "react";
import { AlertCircle, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useDeleteDnsRecord } from "@/features/dns-records/queries";
import { useFlashbar } from "@/hooks/useFlashbar";
import { ApiClientError } from "@/lib/apiClient";
import type { DnsRecord } from "@/types/dnsRecord";

export function DeleteRecordModal({
  zoneId,
  record,
  onClose,
}: {
  zoneId: string;
  record: DnsRecord | null;
  onClose: () => void;
}) {
  const { pushMessage } = useFlashbar();
  const deleteMutation = useDeleteDnsRecord(zoneId);
  const [confirmSystem, setConfirmSystem] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    if (record) {
      setConfirmSystem(false);
      setApiError(null);
    }
  }, [record]);

  if (!record) {
    return null;
  }

  const canDelete = !record.is_system_default || confirmSystem;

  const handleDelete = () => {
    if (!canDelete) return;
    setApiError(null);
    deleteMutation.mutate(
      { recordId: record.id, confirmSystemDefault: record.is_system_default },
      {
        onSuccess: () => {
          pushMessage({
            type: "success",
            header: `Record "${record.name}" (${record.record_type}) deleted`,
            content: "DNS record removed from SQLite.",
          });
          onClose();
        },
        onError: (err) => {
          setApiError(err instanceof ApiClientError ? err.message : "Failed to delete record.");
        },
      }
    );
  };

  return (
    <Modal
      open={Boolean(record)}
      title="Delete record"
      onClose={onClose}
      footer={
        <>
          <Button variant="normal" autoFocus onClick={onClose} disabled={deleteMutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={!canDelete}
            loading={deleteMutation.isPending}
            onClick={handleDelete}
          >
            Delete
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5 text-[13px]">
        {apiError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[6px] border border-[var(--aws-status-danger)] bg-[var(--aws-status-danger-bg)] px-3 py-2"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-status-danger)]"
              aria-hidden="true"
            />
            <span>{apiError}</span>
          </div>
        ) : null}

        <p className="text-[var(--aws-text-secondary)]">
          Confirm deletion of the following DNS resource record set:
        </p>

        <div className="rounded-[6px] border border-[var(--aws-border-subtle)] bg-[var(--aws-surface-alt)] p-3 text-[12px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tech font-bold text-[var(--aws-text-primary)]">
              {record.name}
            </span>
            <Badge tone="info" monospace>
              {record.record_type}
            </Badge>
          </div>
          <div className="mt-2 text-[var(--aws-text-muted)]">
            TTL: <span className="font-mono-tech text-[var(--aws-text-primary)]">{record.ttl}s</span>
          </div>
          <ul className="font-mono-tech mt-2 space-y-0.5 text-[var(--aws-text-secondary)]">
            {record.values.map((v, i) => (
              <li key={i} className="break-all">
                {v}
              </li>
            ))}
          </ul>
        </div>

        {record.is_system_default ? (
          <div className="flex flex-col gap-2 rounded-[6px] border border-[var(--aws-status-warning)] bg-[var(--aws-status-warning-bg)] p-3">
            <div className="flex items-start gap-2">
              <TriangleAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-status-warning)]"
                aria-hidden="true"
              />
              <p className="text-[12px] font-medium text-[var(--aws-text-primary)]">
                This is the system-provisioned apex NS record. Removing authoritative nameservers is
                not recommended in production.
              </p>
            </div>
            <label className="flex cursor-pointer items-start gap-2 text-[12px] text-[var(--aws-text-primary)]">
              <input
                type="checkbox"
                checked={confirmSystem}
                onChange={(e) => setConfirmSystem(e.target.checked)}
                className="mt-0.5 accent-[var(--aws-primary)]"
              />
              <span>I understand and want to delete this default apex NS record.</span>
            </label>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
