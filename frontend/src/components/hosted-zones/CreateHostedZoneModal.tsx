"use client";

import { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useAuth } from "@/features/auth/AuthProvider";
import { useCreateHostedZone } from "@/features/hosted-zones/queries";
import { createHostedZoneSchema } from "@/features/hosted-zones/validation";
import { useFlashbar } from "@/hooks/useFlashbar";
import { ApiClientError } from "@/lib/apiClient";
import type { ZoneType } from "@/types/hostedZone";

export function CreateHostedZoneModal({
  open,
  onClose,
  initialDomainName,
}: {
  open: boolean;
  onClose: () => void;
  initialDomainName?: string;
}) {
  const { availableVpcs } = useAuth();
  const { pushMessage } = useFlashbar();
  const createMutation = useCreateHostedZone();

  const [domainName, setDomainName] = useState(initialDomainName ?? "");
  const [zoneType, setZoneType] = useState<ZoneType>("PUBLIC");
  const [comment, setComment] = useState("");
  const [vpcId, setVpcId] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    if (open && initialDomainName) {
      setDomainName(initialDomainName);
    }
  }, [open, initialDomainName]);

  const resetForm = () => {
    setDomainName("");
    setZoneType("PUBLIC");
    setComment("");
    setVpcId("");
    setFieldErrors({});
    setApiError(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    const parsed = createHostedZoneSchema.safeParse({
      domain_name: domainName,
      zone_type: zoneType,
      comment,
      vpc_id: zoneType === "PRIVATE" ? vpcId || availableVpcs[0]?.id || "" : null,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    createMutation.mutate(
      {
        domain_name: parsed.data.domain_name,
        zone_type: parsed.data.zone_type,
        comment: parsed.data.comment,
        vpc_id: parsed.data.zone_type === "PRIVATE" ? parsed.data.vpc_id : null,
      },
      {
        onSuccess: (created) => {
          pushMessage({
            type: "success",
            header: `Hosted zone "${created.domain_name}" created`,
            content: `Zone ID ${created.id} provisioned with 4 authoritative Route 53 nameservers.`,
          });
          handleClose();
        },
        onError: (err) => {
          if (err instanceof ApiClientError) {
            setApiError(err.message);
          } else {
            setApiError("Failed to create hosted zone.");
          }
        },
      }
    );
  };

  return (
    <Modal
      open={open}
      title="Create hosted zone"
      onClose={handleClose}
      size="lg"
      footer={
        <>
          <Button variant="normal" onClick={handleClose} disabled={createMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-hosted-zone-form"
            variant="primary"
            loading={createMutation.isPending}
          >
            Create hosted zone
          </Button>
        </>
      }
    >
      <form id="create-hosted-zone-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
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

        <Input
          label="Domain name"
          value={domainName}
          onChange={(e) => setDomainName(e.target.value)}
          placeholder="example.com"
          hint="Enter the fully qualified domain name for which you want Route 53 to route traffic."
          error={fieldErrors.domain_name}
          monospace
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          required
        />

        <Input
          label="Description - optional"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Production external DNS zone"
          hint="Up to 256 characters."
          error={fieldErrors.comment}
        />

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-[13px] font-semibold text-[var(--aws-text-primary)]">
            Type
          </legend>
          <label className="flex cursor-pointer items-start gap-2.5 rounded-[6px] border border-[var(--aws-border-default)] p-3 hover:bg-[var(--aws-surface-alt)]">
            <input
              type="radio"
              name="zone_type"
              value="PUBLIC"
              checked={zoneType === "PUBLIC"}
              onChange={() => setZoneType("PUBLIC")}
              className="mt-0.5 accent-[var(--aws-primary)]"
            />
            <div className="text-[13px]">
              <div className="font-semibold text-[var(--aws-text-primary)]">Public hosted zone</div>
              <div className="text-[12px] text-[var(--aws-text-secondary)]">
                Determines how traffic is routed on the internet.
              </div>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-[6px] border border-[var(--aws-border-default)] p-3 hover:bg-[var(--aws-surface-alt)]">
            <input
              type="radio"
              name="zone_type"
              value="PRIVATE"
              checked={zoneType === "PRIVATE"}
              onChange={() => {
                setZoneType("PRIVATE");
                if (!vpcId && availableVpcs[0]) {
                  setVpcId(availableVpcs[0].id);
                }
              }}
              className="mt-0.5 accent-[var(--aws-primary)]"
            />
            <div className="text-[13px]">
              <div className="font-semibold text-[var(--aws-text-primary)]">
                Private hosted zone
              </div>
              <div className="text-[12px] text-[var(--aws-text-secondary)]">
                Determines how traffic is routed within one or more Amazon VPCs.
              </div>
            </div>
          </label>
        </fieldset>

        {zoneType === "PRIVATE" ? (
          <Select
            label="VPC to associate with hosted zone"
            value={vpcId || availableVpcs[0]?.id || ""}
            onChange={(e) => setVpcId(e.target.value)}
            error={fieldErrors.vpc_id}
            options={
              availableVpcs.length > 0
                ? availableVpcs.map((vpc) => ({
                    value: vpc.id,
                    label: `${vpc.id} (${vpc.region} — ${vpc.name})`,
                  }))
                : [{ value: "", label: "No mocked VPCs available" }]
            }
          />
        ) : null}
      </form>
    </Modal>
  );
}
