"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useCreateDnsRecord, useUpdateDnsRecord } from "@/features/dns-records/queries";
import { RECORD_TYPE_META } from "@/features/dns-records/recordTypes";
import {
  createInitialDraft,
  extractSubdomainPrefix,
  serializeDraftValues,
  validateLiveValue,
  type CaaRow,
  type RecordDraftValues,
} from "@/features/dns-records/validation";
import { useFlashbar } from "@/hooks/useFlashbar";
import { ApiClientError } from "@/lib/apiClient";
import {
  SUPPORTED_RECORD_TYPES,
  type DnsRecord,
  type DnsRecordType,
} from "@/types/dnsRecord";

type TtlUnit = "1" | "60" | "3600" | "86400";

const TTL_UNIT_OPTIONS = [
  { value: "1", label: "Seconds" },
  { value: "60", label: "Minutes" },
  { value: "3600", label: "Hours" },
  { value: "86400", label: "Days" },
];

const TTL_PRESETS: Array<{ label: string; seconds: number; amount: string; unit: TtlUnit }> = [
  { label: "1m (60s)", seconds: 60, amount: "60", unit: "1" },
  { label: "5m (300s)", seconds: 300, amount: "300", unit: "1" },
  { label: "1h (3600s)", seconds: 3600, amount: "1", unit: "3600" },
  { label: "1d (86400s)", seconds: 86400, amount: "1", unit: "86400" },
];

const CAA_TAG_OPTIONS = [
  { value: "issue", label: "issue" },
  { value: "issuewild", label: "issuewild" },
  { value: "iodef", label: "iodef" },
];

function deriveTtlDisplay(seconds: number): { amount: string; unit: TtlUnit } {
  if (seconds > 0 && seconds % 86400 === 0) {
    return { amount: String(seconds / 86400), unit: "86400" };
  }
  if (seconds > 0 && seconds % 3600 === 0) {
    return { amount: String(seconds / 3600), unit: "3600" };
  }
  return { amount: String(seconds), unit: "1" };
}

export function RecordFormDrawer({
  open,
  zoneId,
  zoneDomain,
  editingRecord,
  onClose,
}: {
  open: boolean;
  zoneId: string;
  zoneDomain: string;
  editingRecord: DnsRecord | null;
  onClose: () => void;
}) {
  const isEdit = Boolean(editingRecord);
  const { pushMessage } = useFlashbar();
  const createMutation = useCreateDnsRecord(zoneId);
  const updateMutation = useUpdateDnsRecord(zoneId);

  const [prefix, setPrefix] = useState("");
  const [recordType, setRecordType] = useState<DnsRecordType>("A");
  const [ttlAmount, setTtlAmount] = useState("300");
  const [ttlUnit, setTtlUnit] = useState<TtlUnit>("1");
  const [draft, setDraft] = useState<RecordDraftValues>(() => createInitialDraft("A"));
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);

    if (editingRecord) {
      setPrefix(extractSubdomainPrefix(editingRecord.name, zoneDomain));
      setRecordType(editingRecord.record_type);
      const ttlParts = deriveTtlDisplay(editingRecord.ttl);
      setTtlAmount(ttlParts.amount);
      setTtlUnit(ttlParts.unit);
      setDraft(createInitialDraft(editingRecord.record_type, editingRecord.values));
    } else {
      setPrefix("");
      setRecordType("A");
      setTtlAmount("300");
      setTtlUnit("1");
      setDraft(createInitialDraft("A"));
    }
  }, [open, editingRecord, zoneDomain]);

  const cleanPrefix = prefix.trim().toLowerCase().replace(/\.+$/, "");
  const resolvedFqdn =
    !cleanPrefix || cleanPrefix === "@"
      ? zoneDomain
      : cleanPrefix === zoneDomain || cleanPrefix.endsWith(`.${zoneDomain}`)
        ? cleanPrefix
        : `${cleanPrefix}.${zoneDomain}`;

  const isApexCname = recordType === "CNAME" && resolvedFqdn === zoneDomain;
  const computedTtlSeconds = Number(ttlAmount) * Number(ttlUnit);
  const isPending = createMutation.isPending || updateMutation.isPending;

  const handleRecordTypeChange = (nextType: DnsRecordType) => {
    setRecordType(nextType);
    setFormError(null);
    setDraft(createInitialDraft(nextType));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!Number.isInteger(computedTtlSeconds) || computedTtlSeconds < 0 || computedTtlSeconds > 2147483647) {
      setFormError("TTL must evaluate to a whole number between 0 and 2,147,483,647 seconds.");
      return;
    }

    const serialized = serializeDraftValues(recordType, draft);
    if (serialized.error) {
      setFormError(serialized.error);
      return;
    }

    if (isEdit && editingRecord) {
      updateMutation.mutate(
        {
          recordId: editingRecord.id,
          payload: {
            name: cleanPrefix,
            ttl: computedTtlSeconds,
            values: serialized.values,
          },
        },
        {
          onSuccess: (updated) => {
            pushMessage({
              type: "success",
              header: `Record "${updated.name}" (${updated.record_type}) updated`,
              content: `TTL ${updated.ttl}s saved with ${updated.values.length} value(s).`,
            });
            onClose();
          },
          onError: (err) => {
            setFormError(err instanceof ApiClientError ? err.message : "Failed to update record.");
          },
        }
      );
      return;
    }

    createMutation.mutate(
      {
        name: cleanPrefix,
        record_type: recordType,
        ttl: computedTtlSeconds,
        values: serialized.values,
        routing_policy: "SIMPLE",
      },
      {
        onSuccess: (created) => {
          pushMessage({
            type: "success",
            header: `Record "${created.name}" (${created.record_type}) created`,
            content: `Persisted in hosted zone ${zoneDomain}.`,
          });
          onClose();
        },
        onError: (err) => {
          setFormError(err instanceof ApiClientError ? err.message : "Failed to create record.");
        },
      }
    );
  };

  const typeMeta = RECORD_TYPE_META[recordType];

  return (
    <Drawer
      open={open}
      title={isEdit ? "Edit record" : "Create record"}
      subtitle={`Hosted zone: ${zoneDomain}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="normal" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="dns-record-form"
            variant="primary"
            loading={isPending}
          >
            {isEdit ? "Save changes" : "Create record"}
          </Button>
        </>
      }
    >
      <form id="dns-record-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[6px] border border-[var(--aws-status-danger)] bg-[var(--aws-status-danger-bg)] px-3 py-2.5 text-[13px]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-status-danger)]"
              aria-hidden="true"
            />
            <span>{formError}</span>
          </div>
        ) : null}

        {/* Record Name with Route 53 .domain suffix */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="record-prefix-input"
            className="text-[13px] font-semibold text-[var(--aws-text-primary)]"
          >
            Record name
          </label>
          <div className="flex items-stretch">
            <input
              id="record-prefix-input"
              type="text"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              placeholder="Leave blank for zone apex (e.g., www, api, _dmarc)"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="font-mono-tech h-8 min-w-0 flex-1 rounded-l-[6px] border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] px-2.5 text-[13px] text-[var(--aws-text-primary)] placeholder:font-sans placeholder:text-[var(--aws-text-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--aws-primary)]"
            />
            <span
              title={`.${zoneDomain}`}
              className="font-mono-tech inline-flex max-w-[140px] sm:max-w-xs items-center truncate rounded-r-[6px] border border-l-0 border-[var(--aws-border-input)] bg-[var(--aws-surface-alt)] px-3 text-[12px] text-[var(--aws-text-secondary)]"
            >
              .{zoneDomain}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--aws-text-muted)]">
            <span>Resolved FQDN:</span>
            <span className="font-mono-tech font-semibold text-[var(--aws-text-primary)]">
              {resolvedFqdn}
            </span>
            {resolvedFqdn === zoneDomain ? <Badge tone="neutral">Zone apex</Badge> : null}
          </div>
        </div>

        {/* Record Type */}
        <Select
          label="Record type"
          value={recordType}
          disabled={isEdit}
          onChange={(e) => handleRecordTypeChange(e.target.value as DnsRecordType)}
          hint={
            isEdit
              ? "Record type cannot be changed for an existing RRSet."
              : typeMeta.hint
          }
          options={SUPPORTED_RECORD_TYPES.map((t) => ({
            value: t,
            label: RECORD_TYPE_META[t].label,
          }))}
        />

        {isApexCname ? (
          <div className="flex items-start gap-2 rounded-[6px] border border-[var(--aws-status-warning)] bg-[var(--aws-status-warning-bg)] px-3 py-2 text-[12px]">
            <TriangleAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-status-warning)]"
              aria-hidden="true"
            />
            <span>
              CNAME records are not permitted at the zone apex (<span className="font-mono-tech">{zoneDomain}</span>). Enter a subdomain prefix such as <span className="font-mono-tech">www</span>.
            </span>
          </div>
        ) : null}

        {/* Type-Aware Record Values */}
        <div className="flex flex-col gap-2.5 rounded-[6px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[13px] font-bold text-[var(--aws-text-primary)]">
                Value / Route traffic to
              </h2>
              <p className="text-[12px] text-[var(--aws-text-muted)]">{typeMeta.hint}</p>
            </div>
            {recordType !== "CNAME" ? (
              <Button
                variant="normal"
                size="sm"
                onClick={() => {
                  setDraft((prev) => {
                    if (recordType === "MX") {
                      return { ...prev, mxRows: [...prev.mxRows, { priority: "20", exchange: "" }] };
                    }
                    if (recordType === "SRV") {
                      return {
                        ...prev,
                        srvRows: [
                          ...prev.srvRows,
                          { priority: "10", weight: "5", port: "443", target: "" },
                        ],
                      };
                    }
                    if (recordType === "CAA") {
                      return {
                        ...prev,
                        caaRows: [
                          ...prev.caaRows,
                          { flags: "0", tag: "issue", value: "" },
                        ],
                      };
                    }
                    return { ...prev, simpleValues: [...prev.simpleValues, ""] };
                  });
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add value</span>
              </Button>
            ) : null}
          </div>

          {recordType === "MX" ? (
            <div className="space-y-2.5">
              {draft.mxRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 items-end gap-2">
                  <div className="sm:col-span-3">
                    <Input
                      label={idx === 0 ? "Priority" : undefined}
                      aria-label={`MX priority ${idx + 1}`}
                      type="number"
                      min={0}
                      max={65535}
                      value={row.priority}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((prev) => ({
                          ...prev,
                          mxRows: prev.mxRows.map((item, i) =>
                            i === idx ? { ...item, priority: val } : item
                          ),
                        }));
                      }}
                      monospace
                    />
                  </div>
                  <div className={draft.mxRows.length > 1 ? "sm:col-span-8" : "sm:col-span-9"}>
                    <Input
                      label={idx === 0 ? "Mail server hostname" : undefined}
                      aria-label={`MX mail server ${idx + 1}`}
                      placeholder="mail.example.com"
                      value={row.exchange}
                      error={validateLiveValue("MX", row.exchange)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((prev) => ({
                          ...prev,
                          mxRows: prev.mxRows.map((item, i) =>
                            i === idx ? { ...item, exchange: val } : item
                          ),
                        }));
                      }}
                      monospace
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                  </div>
                  {draft.mxRows.length > 1 ? (
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        aria-label={`Remove MX row ${idx + 1}`}
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            mxRows: prev.mxRows.filter((_, i) => i !== idx),
                          }))
                        }
                        className="cursor-pointer rounded p-1.5 text-[var(--aws-status-danger)] hover:bg-[var(--aws-status-danger-bg)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : recordType === "SRV" ? (
            <div className="space-y-2.5">
              {draft.srvRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-2 sm:grid-cols-12 items-end gap-2">
                  <div className="sm:col-span-2">
                    <Input
                      label={idx === 0 ? "Priority" : undefined}
                      aria-label={`SRV priority ${idx + 1}`}
                      type="number"
                      min={0}
                      max={65535}
                      value={row.priority}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((prev) => ({
                          ...prev,
                          srvRows: prev.srvRows.map((item, i) =>
                            i === idx ? { ...item, priority: val } : item
                          ),
                        }));
                      }}
                      monospace
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label={idx === 0 ? "Weight" : undefined}
                      aria-label={`SRV weight ${idx + 1}`}
                      type="number"
                      min={0}
                      max={65535}
                      value={row.weight}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((prev) => ({
                          ...prev,
                          srvRows: prev.srvRows.map((item, i) =>
                            i === idx ? { ...item, weight: val } : item
                          ),
                        }));
                      }}
                      monospace
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label={idx === 0 ? "Port" : undefined}
                      aria-label={`SRV port ${idx + 1}`}
                      type="number"
                      min={0}
                      max={65535}
                      value={row.port}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((prev) => ({
                          ...prev,
                          srvRows: prev.srvRows.map((item, i) =>
                            i === idx ? { ...item, port: val } : item
                          ),
                        }));
                      }}
                      monospace
                    />
                  </div>
                  <div className={draft.srvRows.length > 1 ? "col-span-2 sm:col-span-5" : "col-span-2 sm:col-span-6"}>
                    <Input
                      label={idx === 0 ? "Target host" : undefined}
                      aria-label={`SRV target ${idx + 1}`}
                      placeholder="sip.example.com"
                      value={row.target}
                      error={validateLiveValue("SRV", row.target)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((prev) => ({
                          ...prev,
                          srvRows: prev.srvRows.map((item, i) =>
                            i === idx ? { ...item, target: val } : item
                          ),
                        }));
                      }}
                      monospace
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                  </div>
                  {draft.srvRows.length > 1 ? (
                    <div className="col-span-2 sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        aria-label={`Remove SRV row ${idx + 1}`}
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            srvRows: prev.srvRows.filter((_, i) => i !== idx),
                          }))
                        }
                        className="cursor-pointer rounded p-1.5 text-[var(--aws-status-danger)] hover:bg-[var(--aws-status-danger-bg)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : recordType === "CAA" ? (
            <div className="space-y-2.5">
              {draft.caaRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-2 sm:grid-cols-12 items-end gap-2">
                  <div className="sm:col-span-2">
                    <Input
                      label={idx === 0 ? "Flags" : undefined}
                      aria-label={`CAA flags ${idx + 1}`}
                      type="number"
                      min={0}
                      max={255}
                      value={row.flags}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((prev) => ({
                          ...prev,
                          caaRows: prev.caaRows.map((item, i) =>
                            i === idx ? { ...item, flags: val } : item
                          ),
                        }));
                      }}
                      monospace
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Select
                      label={idx === 0 ? "Tag" : undefined}
                      aria-label={`CAA tag ${idx + 1}`}
                      value={row.tag}
                      options={CAA_TAG_OPTIONS}
                      onChange={(e) => {
                        const val = e.target.value as CaaRow["tag"];
                        setDraft((prev) => ({
                          ...prev,
                          caaRows: prev.caaRows.map((item, i) =>
                            i === idx ? { ...item, tag: val } : item
                          ),
                        }));
                      }}
                    />
                  </div>
                  <div className={draft.caaRows.length > 1 ? "col-span-2 sm:col-span-6" : "col-span-2 sm:col-span-7"}>
                    <Input
                      label={idx === 0 ? "CA domain / iodef" : undefined}
                      aria-label={`CAA value ${idx + 1}`}
                      placeholder="letsencrypt.org"
                      value={row.value}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft((prev) => ({
                          ...prev,
                          caaRows: prev.caaRows.map((item, i) =>
                            i === idx ? { ...item, value: val } : item
                          ),
                        }));
                      }}
                      monospace
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                  </div>
                  {draft.caaRows.length > 1 ? (
                    <div className="col-span-2 sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        aria-label={`Remove CAA row ${idx + 1}`}
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            caaRows: prev.caaRows.filter((_, i) => i !== idx),
                          }))
                        }
                        className="cursor-pointer rounded p-1.5 text-[var(--aws-status-danger)] hover:bg-[var(--aws-status-danger-bg)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {draft.simpleValues.map((val, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <div className="flex-1">
                    {recordType === "TXT" ? (
                      <textarea
                        rows={2}
                        aria-label={`TXT value ${idx + 1}`}
                        placeholder={typeMeta.placeholder}
                        value={val}
                        onChange={(e) => {
                          const next = e.target.value;
                          setDraft((prev) => ({
                            ...prev,
                            simpleValues: prev.simpleValues.map((item, i) =>
                              i === idx ? next : item
                            ),
                          }));
                        }}
                        className="font-mono-tech w-full rounded-[6px] border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] px-2.5 py-1.5 text-[13px] text-[var(--aws-text-primary)] placeholder:text-[var(--aws-text-muted)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--aws-primary)]"
                      />
                    ) : (
                      <Input
                        aria-label={`${recordType} value ${idx + 1}`}
                        placeholder={typeMeta.placeholder}
                        value={val}
                        error={validateLiveValue(recordType, val)}
                        onChange={(e) => {
                          const next = e.target.value;
                          setDraft((prev) => ({
                            ...prev,
                            simpleValues: prev.simpleValues.map((item, i) =>
                              i === idx ? next : item
                            ),
                          }));
                        }}
                        monospace
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                      />
                    )}
                  </div>
                  {recordType !== "CNAME" && draft.simpleValues.length > 1 ? (
                    <button
                      type="button"
                      aria-label={`Remove value ${idx + 1}`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          simpleValues: prev.simpleValues.filter((_, i) => i !== idx),
                        }))
                      }
                      className="mt-1 cursor-pointer rounded p-1.5 text-[var(--aws-status-danger)] hover:bg-[var(--aws-status-danger-bg)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* TTL & Routing Policy */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-[var(--aws-text-primary)]">
              TTL (seconds)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <Input
                aria-label="TTL amount"
                type="number"
                min={0}
                value={ttlAmount}
                onChange={(e) => setTtlAmount(e.target.value)}
                monospace
              />
              <Select
                aria-label="TTL unit"
                value={ttlUnit}
                options={TTL_UNIT_OPTIONS}
                onChange={(e) => setTtlUnit(e.target.value as TtlUnit)}
              />
            </div>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {TTL_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setTtlAmount(preset.amount);
                    setTtlUnit(preset.unit);
                  }}
                  className="cursor-pointer rounded border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--aws-text-secondary)] hover:border-[var(--aws-primary)] hover:text-[var(--aws-primary)]"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[13px] font-semibold text-[var(--aws-text-primary)]">
              Routing policy
            </span>
            <div className="flex h-8 items-center justify-between rounded-[6px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-alt)] px-3 text-[13px]">
              <span className="font-medium text-[var(--aws-text-primary)]">Simple routing</span>
              <Badge tone="neutral">Default</Badge>
            </div>
            <p className="text-[12px] text-[var(--aws-text-muted)]">
              Routes traffic directly to the specified value(s).
            </p>
          </div>
        </div>
      </form>
    </Drawer>
  );
}
