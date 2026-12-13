"use client";

import { useEffect, useState } from "react";
import { AlertCircle, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useDeleteHostedZone } from "@/features/hosted-zones/queries";
import { useFlashbar } from "@/hooks/useFlashbar";
import { ApiClientError } from "@/lib/apiClient";
import type { HostedZone } from "@/types/hostedZone";

export function DeleteHostedZoneModal({
  zone,
  onClose,
  onDeleted,
}: {
  zone: HostedZone | null;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const { pushMessage } = useFlashbar();
  const deleteMutation = useDeleteHostedZone();
  const [confirmText, setConfirmText] = useState("");
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    if (zone) {
      setConfirmText("");
      setApiError(null);
    }
  }, [zone]);

  if (!zone) {
    return null;
  }

  const canDelete = confirmText.trim().toLowerCase() === "delete";

  const handleConfirm = () => {
    if (!canDelete) return;
    setApiError(null);
    deleteMutation.mutate(zone.id, {
      onSuccess: () => {
        pushMessage({
          type: "success",
          header: `Hosted zone "${zone.domain_name}" deleted`,
          content: `Removed zone ${zone.id} and ${zone.record_count} associated DNS record(s) from SQLite.`,
        });
        onClose();
        onDeleted?.();
      },
      onError: (err) => {
        setApiError(err instanceof ApiClientError ? err.message : "Failed to delete hosted zone.");
      },
    });
  };

  return (
    <Modal
      open={Boolean(zone)}
      title={`Delete "${zone.domain_name}"?`}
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
            onClick={handleConfirm}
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

        <div className="flex items-start gap-2.5 rounded-[6px] border border-[var(--aws-status-warning)] bg-[var(--aws-status-warning-bg)] px-3 py-2.5">
          <TriangleAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-status-warning)]"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold text-[var(--aws-text-primary)]">
              This action permanently deletes the hosted zone and all child DNS records.
            </p>
            <p className="mt-1 text-[12px] text-[var(--aws-text-secondary)]">
              Zone ID <span className="font-mono-tech">{zone.id}</span> currently contains{" "}
              <strong className="font-mono-tech">{zone.record_count}</strong> record(s).
            </p>
          </div>
        </div>

        <Input
          label='To confirm deletion, type "delete"'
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
