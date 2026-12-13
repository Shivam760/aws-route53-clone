"use client";

import { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useAuth } from "@/features/auth/AuthProvider";
import { useUpdateHostedZone } from "@/features/hosted-zones/queries";
import { editHostedZoneSchema } from "@/features/hosted-zones/validation";
import { useFlashbar } from "@/hooks/useFlashbar";
import { ApiClientError } from "@/lib/apiClient";
import type { HostedZone } from "@/types/hostedZone";

export function EditHostedZoneModal({
  zone,
  onClose,
}: {
  zone: HostedZone | null;
  onClose: () => void;
}) {
  const { availableVpcs } = useAuth();
  const { pushMessage } = useFlashbar();
  const updateMutation = useUpdateHostedZone();

  const [comment, setComment] = useState("");
  const [vpcId, setVpcId] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    if (zone) {
      setComment(zone.comment);
      setVpcId(zone.vpc?.id ?? "");
      setFieldError(undefined);
      setApiError(null);
    }
  }, [zone]);

  if (!zone) {
    return null;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    const parsed = editHostedZoneSchema.safeParse({
      comment,
      vpc_id: zone.zone_type === "PRIVATE" ? vpcId : undefined,
    });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message);
      return;
    }

    setFieldError(undefined);
    updateMutation.mutate(
      {
        zoneId: zone.id,
        payload: {
          comment: parsed.data.comment,
          ...(zone.zone_type === "PRIVATE" ? { vpc_id: parsed.data.vpc_id } : {}),
        },
      },
      {
        onSuccess: (updated) => {
          pushMessage({
            type: "success",
            header: `Hosted zone "${updated.domain_name}" updated`,
          });
          onClose();
        },
        onError: (err) => {
          setApiError(
            err instanceof ApiClientError ? err.message : "Failed to update hosted zone."
          );
        },
      }
    );
  };

  return (
    <Modal
      open={Boolean(zone)}
      title="Edit hosted zone"
      onClose={onClose}
      footer={
        <>
          <Button variant="normal" onClick={onClose} disabled={updateMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="edit-hosted-zone-form"
            variant="primary"
            loading={updateMutation.isPending}
          >
            Save changes
          </Button>
        </>
      }
    >
      <form id="edit-hosted-zone-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        {apiError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[6px] border border-[var(--aws-status-danger)] bg-[var(--aws-status-danger-bg)] px-3 py-2 text-[13px]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-status-danger)]"
              aria-hidden="true"
            />
            <span>{apiError}</span>
          </div>
        ) : null}

        <div className="rounded-[6px] border border-[var(--aws-border-subtle)] bg-[var(--aws-surface-alt)] px-3 py-2.5 text-[12px]">
          <div className="flex justify-between gap-2">
            <span className="text-[var(--aws-text-muted)]">Domain name</span>
            <span className="font-mono-tech font-semibold text-[var(--aws-text-primary)]">
              {zone.domain_name}
            </span>
          </div>
          <div className="mt-1 flex justify-between gap-2">
            <span className="text-[var(--aws-text-muted)]">Hosted zone ID</span>
            <span className="font-mono-tech text-[var(--aws-text-secondary)]">{zone.id}</span>
          </div>
        </div>

        <Input
          label="Description"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Add a description for this hosted zone"
          hint="Domain name and zone type are immutable after creation."
          error={fieldError}
        />

        {zone.zone_type === "PRIVATE" ? (
          <Select
            label="Associated VPC"
            value={vpcId}
            onChange={(e) => setVpcId(e.target.value)}
            options={availableVpcs.map((vpc) => ({
              value: vpc.id,
              label: `${vpc.id} (${vpc.region} — ${vpc.name})`,
            }))}
          />
        ) : null}
      </form>
    </Modal>
  );
}
