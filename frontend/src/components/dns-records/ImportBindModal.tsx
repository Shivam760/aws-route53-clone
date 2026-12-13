"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Upload } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useImportBind } from "@/features/dns-records/queries";
import { useFlashbar } from "@/hooks/useFlashbar";
import { ApiClientError } from "@/lib/apiClient";
import type { BindImportResponse } from "@/types/hostedZone";

export function ImportBindModal({
  open,
  zoneId,
  zoneDomain,
  onClose,
}: {
  open: boolean;
  zoneId: string;
  zoneDomain: string;
  onClose: () => void;
}) {
  const { pushMessage } = useFlashbar();
  const importMutation = useImportBind(zoneId);

  const [bindContent, setBindContent] = useState("");
  const [conflictStrategy, setConflictStrategy] = useState<"skip" | "overwrite">("skip");
  const [preview, setPreview] = useState<BindImportResponse | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setBindContent("");
      setConflictStrategy("skip");
      setPreview(null);
      setApiError(null);
    }
  }, [open]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setBindContent(text);
    setPreview(null);
    setApiError(null);
  };

  const handlePreview = () => {
    if (!bindContent.trim()) {
      setApiError("Paste BIND zone content or upload a .zone file first.");
      return;
    }
    setApiError(null);
    importMutation.mutate(
      { bind_content: bindContent, conflict_strategy: conflictStrategy, dry_run: true },
      {
        onSuccess: (res) => setPreview(res),
        onError: (err) => {
          setApiError(err instanceof ApiClientError ? err.message : "Failed to parse BIND zone file.");
        },
      }
    );
  };

  const handleCommit = () => {
    if (!preview?.can_import) return;
    setApiError(null);
    importMutation.mutate(
      { bind_content: bindContent, conflict_strategy: conflictStrategy, dry_run: false },
      {
        onSuccess: (res) => {
          pushMessage({
            type: "success",
            header: `BIND import completed for "${zoneDomain}"`,
            content: `${res.created_count} created, ${res.updated_count} updated, ${res.skipped_count} skipped.`,
          });
          onClose();
        },
        onError: (err) => {
          setApiError(err instanceof ApiClientError ? err.message : "BIND import failed.");
        },
      }
    );
  };

  return (
    <Modal
      open={open}
      title="Import BIND zone file"
      onClose={onClose}
      size="lg"
      footer={
        <>
          <Button variant="normal" onClick={onClose} disabled={importMutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="normal"
            onClick={handlePreview}
            loading={importMutation.isPending && !preview}
          >
            Validate &amp; preview
          </Button>
          <Button
            variant="primary"
            disabled={!preview?.can_import}
            loading={importMutation.isPending && Boolean(preview)}
            onClick={handleCommit}
          >
            Import records
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-[13px]">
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

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-[20px] border border-[var(--aws-primary)] bg-[var(--aws-surface-bg)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--aws-primary)] hover:bg-[var(--aws-surface-hover)]">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload .zone / .txt file</span>
            <input
              type="file"
              accept=".zone,.txt,.db"
              onChange={(e) => void handleFileUpload(e)}
              className="visually-hidden"
            />
          </label>

          <div className="w-56">
            <Select
              label="Conflict strategy"
              value={conflictStrategy}
              onChange={(e) => {
                setConflictStrategy(e.target.value as "skip" | "overwrite");
                setPreview(null);
              }}
              options={[
                { value: "skip", label: "Skip existing records" },
                { value: "overwrite", label: "Overwrite matching RRSets" },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="bind-content-input"
            className="text-[13px] font-semibold text-[var(--aws-text-primary)]"
          >
            BIND zone records ({zoneDomain})
          </label>
          <textarea
            id="bind-content-input"
            rows={7}
            value={bindContent}
            onChange={(e) => {
              setBindContent(e.target.value);
              setPreview(null);
            }}
            placeholder={`$ORIGIN ${zoneDomain}.\n$TTL 300\nwww IN A 192.0.2.10\n_dmarc IN TXT "v=DMARC1; p=none;"`}
            spellCheck={false}
            className="font-mono-tech w-full rounded-[6px] border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] p-2.5 text-[12px] text-[var(--aws-text-primary)] placeholder:text-[var(--aws-text-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--aws-primary)]"
          />
        </div>

        {preview ? (
          <div className="space-y-3 rounded-[6px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[var(--aws-text-primary)]">Import preview</span>
              <div className="flex flex-wrap gap-2">
                <Badge tone="success">Create: {preview.created_count}</Badge>
                <Badge tone="info">Update: {preview.updated_count}</Badge>
                <Badge tone="neutral">Skip: {preview.skipped_count}</Badge>
                {preview.errors.length > 0 ? (
                  <Badge tone="danger">Errors: {preview.errors.length}</Badge>
                ) : null}
              </div>
            </div>

            {preview.errors.length > 0 ? (
              <div
                role="alert"
                className="space-y-1 rounded border border-[var(--aws-status-danger)] bg-[var(--aws-status-danger-bg)] p-2.5 text-[12px]"
              >
                <p className="font-semibold text-[var(--aws-status-danger)]">
                  Validation errors must be fixed before importing:
                </p>
                <ul className="list-disc space-y-0.5 pl-4">
                  {preview.errors.map((err, i) => (
                    <li key={i}>
                      <span className="font-mono-tech font-semibold">Line {err.line_number}:</span>{" "}
                      {err.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {preview.preview_items.length > 0 ? (
              <div className="max-h-44 overflow-y-auto rounded border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)]">
                <table className="w-full border-collapse text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] text-[var(--aws-text-secondary)]">
                      <th className="px-2.5 py-1.5 font-semibold">Action</th>
                      <th className="px-2.5 py-1.5 font-semibold">Name</th>
                      <th className="px-2.5 py-1.5 font-semibold">Type</th>
                      <th className="px-2.5 py-1.5 font-semibold">TTL</th>
                      <th className="px-2.5 py-1.5 font-semibold">Values</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.preview_items.map((item) => (
                      <tr
                        key={`${item.name}-${item.record_type}`}
                        className="border-b border-[var(--aws-border-subtle)]"
                      >
                        <td className="px-2.5 py-1.5">
                          <Badge
                            tone={
                              item.action === "create"
                                ? "success"
                                : item.action === "update"
                                  ? "info"
                                  : "neutral"
                            }
                          >
                            {item.action}
                          </Badge>
                        </td>
                        <td className="font-mono-tech px-2.5 py-1.5">{item.name}</td>
                        <td className="font-mono-tech px-2.5 py-1.5">{item.record_type}</td>
                        <td className="font-mono-tech px-2.5 py-1.5">{item.ttl}</td>
                        <td className="font-mono-tech px-2.5 py-1.5">
                          {item.values.join(", ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
