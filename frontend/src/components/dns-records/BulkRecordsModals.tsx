"use client";

import { useEffect, useState } from "react";
import { AlertCircle, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import {
  useBulkDeleteDnsRecords,
  useBulkUpdateRecordsTtl,
} from "@/features/dns-records/queries";
import { useFlashbar } from "@/hooks/useFlashbar";
import { ApiClientError } from "@/lib/apiClient";
import type { DnsRecord } from "@/types/dnsRecord";

export function BulkDeleteRecordsModal({
  zoneId,
  records,
  onClose,
  onCompleted,
}: {
  zoneId: string;
  records: DnsRecord[];
  onClose: () => void;
  onCompleted: () => void;
}) {
  const { pushMessage } = useFlashbar();
  const bulkDeleteMutation = useBulkDeleteDnsRecords(zoneId);
  const [confirmText, setConfirmText] = useState("");
  const [confirmSystem, setConfirmSystem] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const open = records.length > 0;
  const includesSystem = records.some((r) => r.is_system_default);

  useEffect(() => {
    if (open) {
      setConfirmText("");
      setConfirmSystem(false);
      setApiError(null);
    }
  }, [open]);

  if (!open) return null;

  const canDelete =
    confirmText.trim().toLowerCase() === "delete" && (!includesSystem || confirmSystem);

  const handleConfirm = () => {
    if (!canDelete) return;
    setApiError(null);
    bulkDeleteMutation.mutate(
      {
        record_ids: records.map((r) => r.id),
        confirm_system_default: includesSystem && confirmSystem,
      },
      {
        onSuccess: (res) => {
          pushMessage({
            type: "success",
            header: `Deleted ${res.deleted_count} DNS record(s)`,
            content: "Selected records removed from SQLite.",
          });
          onCompleted();
          onClose();
        },
        onError: (err) => {
          setApiError(err instanceof ApiClientError ? err.message : "Bulk delete failed.");
        },
      }
    );
  };

  return (
    <Modal
      open={open}
      title={`Delete ${records.length} selected record(s)?`}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <Button variant="normal" autoFocus onClick={onClose} disabled={bulkDeleteMutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={!canDelete}
            loading={bulkDeleteMutation.isPending}
            onClick={handleConfirm}
          >
            Delete {records.length} record(s)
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
          Preview of records that will be permanently deleted:
        </p>

        <div className="max-h-48 overflow-y-auto rounded-[6px] border border-[var(--aws-border-default)]">
          <table className="w-full border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] text-[var(--aws-text-secondary)]">
                <th className="px-3 py-1.5 font-semibold">Record name</th>
                <th className="px-3 py-1.5 font-semibold">Type</th>
                <th className="px-3 py-1.5 font-semibold">TTL</th>
              </tr>
            </thead>
            <tbody>
              {records.map((rec) => (
                <tr key={rec.id} className="border-b border-[var(--aws-border-subtle)]">
                  <td className="font-mono-tech px-3 py-1.5">{rec.name}</td>
                  <td className="px-3 py-1.5">
                    <Badge tone="info" monospace>
                      {rec.record_type}
                    </Badge>
                  </td>
                  <td className="font-mono-tech px-3 py-1.5">{rec.ttl}s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {includesSystem ? (
          <div className="flex flex-col gap-2 rounded-[6px] border border-[var(--aws-status-warning)] bg-[var(--aws-status-warning-bg)] p-3">
            <div className="flex items-start gap-2">
              <TriangleAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-status-warning)]"
                aria-hidden="true"
              />
              <span className="text-[12px]">
                Selection includes a system-provisioned apex NS record.
              </span>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-[12px]">
              <input
                type="checkbox"
                checked={confirmSystem}
                onChange={(e) => setConfirmSystem(e.target.checked)}
                className="accent-[var(--aws-primary)]"
              />
              <span>Confirm deletion of protected system apex NS record</span>
            </label>
          </div>
        ) : null}

        <Input
          label='To confirm bulk deletion, type "delete"'
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder="delete"
          monospace
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
        />
      </div>
    </Modal>
  );
}

export function BulkEditTtlModal({
  zoneId,
  records,
  onClose,
  onCompleted,
}: {
  zoneId: string;
  records: DnsRecord[];
  onClose: () => void;
  onCompleted: () => void;
}) {
  const { pushMessage } = useFlashbar();
  const bulkTtlMutation = useBulkUpdateRecordsTtl(zoneId);
  const [ttlInput, setTtlInput] = useState("300");
  const [apiError, setApiError] = useState<string | null>(null);

  const open = records.length > 0;

  useEffect(() => {
    if (open) {
      setTtlInput("300");
      setApiError(null);
    }
  }, [open]);

  if (!open) return null;

  const parsedTtl = Number(ttlInput);
  const validTtl = Number.isInteger(parsedTtl) && parsedTtl >= 0 && parsedTtl <= 2147483647;

  const handleApply = () => {
    if (!validTtl) {
      setApiError("Enter a valid integer TTL between 0 and 2,147,483,647 seconds.");
      return;
    }
    setApiError(null);
    bulkTtlMutation.mutate(
      { record_ids: records.map((r) => r.id), ttl: parsedTtl },
      {
        onSuccess: (res) => {
          pushMessage({
            type: "success",
            header: `Updated TTL to ${parsedTtl}s for ${res.updated_count} record(s)`,
          });
          onCompleted();
          onClose();
        },
        onError: (err) => {
          setApiError(err instanceof ApiClientError ? err.message : "Bulk TTL update failed.");
        },
      }
    );
  };

  return (
    <Modal
      open={open}
      title={`Bulk edit TTL (${records.length} records)`}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <Button variant="normal" onClick={onClose} disabled={bulkTtlMutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!validTtl}
            loading={bulkTtlMutation.isPending}
            onClick={handleApply}
          >
            Apply TTL change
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

        <div className="flex flex-col gap-2">
          <Input
            label="New TTL (seconds)"
            type="number"
            min={0}
            value={ttlInput}
            onChange={(e) => setTtlInput(e.target.value)}
            monospace
          />
          <div className="flex flex-wrap gap-1.5">
            {[60, 300, 3600, 86400].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setTtlInput(String(val))}
                className="cursor-pointer rounded border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--aws-text-secondary)] hover:border-[var(--aws-primary)] hover:text-[var(--aws-primary)]"
              >
                {val}s
              </button>
            ))}
          </div>
        </div>

        <p className="text-[var(--aws-text-secondary)]">Preview of TTL changes:</p>
        <div className="max-h-48 overflow-y-auto rounded-[6px] border border-[var(--aws-border-default)]">
          <table className="w-full border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] text-[var(--aws-text-secondary)]">
                <th className="px-3 py-1.5 font-semibold">Record name</th>
                <th className="px-3 py-1.5 font-semibold">Type</th>
                <th className="px-3 py-1.5 font-semibold">Current TTL</th>
                <th className="px-3 py-1.5 font-semibold">New TTL</th>
              </tr>
            </thead>
            <tbody>
              {records.map((rec) => (
                <tr key={rec.id} className="border-b border-[var(--aws-border-subtle)]">
                  <td className="font-mono-tech px-3 py-1.5">{rec.name}</td>
                  <td className="font-mono-tech px-3 py-1.5">{rec.record_type}</td>
                  <td className="font-mono-tech px-3 py-1.5 text-[var(--aws-text-muted)]">
                    {rec.ttl}s
                  </td>
                  <td className="font-mono-tech px-3 py-1.5 font-semibold text-[var(--aws-primary)]">
                    {validTtl ? `${parsedTtl}s` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}
