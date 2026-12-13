"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, Info, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { RECORD_TYPE_META } from "@/features/dns-records/recordTypes";
import {
  createInitialDraft,
  serializeDraftValues,
  validateLiveValue,
  type CaaRow,
  type RecordDraftValues,
} from "@/features/dns-records/validation";
import { useHostedZone } from "@/features/hosted-zones/queries";
import { useFlashbar } from "@/hooks/useFlashbar";
import { apiClient, ApiClientError } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import { SUPPORTED_RECORD_TYPES, type DnsRecord, type DnsRecordType } from "@/types/dnsRecord";
import { useQueryClient } from "@tanstack/react-query";

interface StagedRecord {
  key: string;
  prefix: string;
  recordType: DnsRecordType;
  ttlSeconds: string;
  simpleTextarea: string;
  draft: RecordDraftValues;
  error?: string;
}

const TTL_QUICK_PILLS = [
  { label: "1m", seconds: "60" },
  { label: "1h", seconds: "3600" },
  { label: "1d", seconds: "86400" },
];

const CAA_TAG_OPTIONS = [
  { value: "issue", label: "issue" },
  { value: "issuewild", label: "issuewild" },
  { value: "iodef", label: "iodef" },
];

function createEmptyStagedRecord(index: number): StagedRecord {
  return {
    key: `rec-${Date.now()}-${index}`,
    prefix: "",
    recordType: "A",
    ttlSeconds: "300",
    simpleTextarea: "",
    draft: createInitialDraft("A"),
  };
}

function isStructuredType(type: DnsRecordType): boolean {
  return type === "MX" || type === "SRV" || type === "CAA";
}

export function QuickCreateRecordView({ zoneId }: { zoneId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { pushMessage } = useFlashbar();
  const zoneQuery = useHostedZone(zoneId);

  const [infoOpen, setInfoOpen] = useState(false);
  const [records, setRecords] = useState<StagedRecord[]>(() => [createEmptyStagedRecord(1)]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (zoneQuery.isLoading) {
    return (
      <div className="rounded-[8px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-6 text-[13px] text-[var(--aws-text-muted)]">
        Loading hosted zone…
      </div>
    );
  }

  if (zoneQuery.isError || !zoneQuery.data) {
    return (
      <div className="rounded-[8px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-6">
        <p className="text-[14px] font-bold text-[var(--aws-status-danger)]">
          Hosted zone not found
        </p>
        <Link
          href="/hosted-zones"
          className="mt-2 inline-block text-[13px] font-semibold text-[var(--aws-primary)] hover:underline"
        >
          Return to Hosted zones
        </Link>
      </div>
    );
  }

  const zone = zoneQuery.data;

  const updateRecord = (key: string, updater: (rec: StagedRecord) => StagedRecord) => {
    setRecords((prev) => prev.map((rec) => (rec.key === key ? updater(rec) : rec)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    // Validate all staged records upfront
    const payloads: Array<{
      key: string;
      name: string;
      record_type: DnsRecordType;
      ttl: number;
      values: string[];
    }> = [];

    let hasInvalid = false;
    const validatedRecords = records.map((rec) => {
      const cleanPrefix = rec.prefix.trim().replace(/\.+$/, "");
      const ttlNum = Number(rec.ttlSeconds);
      if (!Number.isInteger(ttlNum) || ttlNum < 0 || ttlNum > 2147483647) {
        hasInvalid = true;
        return { ...rec, error: "TTL must be a non-negative integer (seconds)." };
      }

      if (rec.recordType === "CNAME" && (cleanPrefix === "" || cleanPrefix === "@")) {
        hasInvalid = true;
        return { ...rec, error: "CNAME records cannot be placed at the zone apex." };
      }

      const effectiveDraft: RecordDraftValues = isStructuredType(rec.recordType)
        ? rec.draft
        : {
            ...rec.draft,
            simpleValues: rec.simpleTextarea
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter(Boolean),
          };

      const serialized = serializeDraftValues(rec.recordType, effectiveDraft);
      if (serialized.error) {
        hasInvalid = true;
        return { ...rec, error: serialized.error };
      }

      payloads.push({
        key: rec.key,
        name: cleanPrefix,
        record_type: rec.recordType,
        ttl: ttlNum,
        values: serialized.values,
      });

      return { ...rec, error: undefined };
    });

    setRecords(validatedRecords);
    if (hasInvalid) return;

    setSubmitting(true);
    try {
      for (const item of payloads) {
        await apiClient.post<DnsRecord>(`/hosted-zones/${zoneId}/records`, {
          name: item.name,
          record_type: item.record_type,
          ttl: item.ttl,
          values: item.values,
          routing_policy: "SIMPLE",
        });
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dns-records", zoneId] }),
        queryClient.invalidateQueries({ queryKey: ["hosted-zone", zoneId] }),
        queryClient.invalidateQueries({ queryKey: ["hosted-zones"] }),
        queryClient.invalidateQueries({ queryKey: ["audit-logs"] }),
      ]);

      pushMessage({
        type: "success",
        header: `Successfully created ${payloads.length} record${payloads.length > 1 ? "s" : ""}`,
        content: `Persisted in hosted zone ${zone.domain_name}.`,
      });
      router.push(`/hosted-zones/${zoneId}`);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError ? err.message : "Failed to create DNS record(s)."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <Breadcrumbs
          items={[
            { label: "Route 53", href: "/dashboard" },
            { label: "Hosted zones", href: "/hosted-zones" },
            { label: zone.domain_name, href: `/hosted-zones/${zoneId}` },
            { label: "Create record" },
          ]}
        />

        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[22px] font-bold tracking-tight text-[var(--aws-text-primary)]">
            Create record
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
              Stage one or more DNS record sets for{" "}
              <span className="font-mono-tech font-semibold">{zone.domain_name}</span>. All records
              are validated and persisted in local SQLite.
            </span>
          </div>
        ) : null}
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[8px] border border-[var(--aws-status-danger)] bg-[var(--aws-status-danger-bg)] px-4 py-3 text-[13px]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-status-danger)]"
              aria-hidden="true"
            />
            <span>{formError}</span>
          </div>
        ) : null}

        <section className="rounded-[12px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-5 shadow-[0_1px_2px_rgba(0,7,22,0.05)]">
          <div className="mb-4 flex items-center justify-between border-b border-[var(--aws-border-subtle)] pb-3">
            <h2 className="text-[18px] font-bold text-[var(--aws-text-primary)]">
              Quick create record
            </h2>
            <span className="font-mono-tech text-[12px] text-[var(--aws-text-muted)]">
              {zone.domain_name}
            </span>
          </div>

          <div className="space-y-6">
            {records.map((rec, idx) => {
              const typeMeta = RECORD_TYPE_META[rec.recordType];
              const cleanPrefix = rec.prefix.trim().replace(/\.+$/, "");
              const resolvedFqdn =
                cleanPrefix === "" || cleanPrefix === "@"
                  ? zone.domain_name
                  : `${cleanPrefix}.${zone.domain_name}`;
              const isApexCname = rec.recordType === "CNAME" && resolvedFqdn === zone.domain_name;

              const textareaLines = rec.simpleTextarea
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter(Boolean);
              const firstLineError =
                !isStructuredType(rec.recordType) && textareaLines.length > 0
                  ? textareaLines
                      .map((line) => validateLiveValue(rec.recordType, line))
                      .find(Boolean)
                  : undefined;

              return (
                <div
                  key={rec.key}
                  className={cn(
                    "space-y-4",
                    idx > 0 && "border-t border-[var(--aws-border-default)] pt-5"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[14px] font-bold text-[var(--aws-text-primary)]">
                      ▼ Record {idx + 1}
                    </h3>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={records.length === 1}
                      onClick={() =>
                        setRecords((prev) => prev.filter((item) => item.key !== rec.key))
                      }
                    >
                      Delete
                    </Button>
                  </div>

                  {rec.error ? (
                    <div
                      role="alert"
                      className="flex items-center gap-2 rounded-[6px] border border-[var(--aws-status-danger)] bg-[var(--aws-status-danger-bg)] px-3 py-2 text-[12px] text-[var(--aws-status-danger)]"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{rec.error}</span>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    {/* Record name */}
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`${rec.key}-name`}
                        className="text-[13px] font-bold text-[var(--aws-text-primary)]"
                      >
                        Record name
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id={`${rec.key}-name`}
                          type="text"
                          value={rec.prefix}
                          onChange={(e) =>
                            updateRecord(rec.key, (r) => ({ ...r, prefix: e.target.value }))
                          }
                          placeholder="subdomain"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          className="font-mono-tech h-8 min-w-0 flex-1 rounded-[6px] border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] px-2.5 text-[13px] text-[var(--aws-text-primary)] placeholder:italic placeholder:text-[var(--aws-text-muted)] focus-visible:outline-2 focus-visible:outline-[var(--aws-primary)]"
                        />
                        <span className="font-mono-tech shrink-0 text-[13px] text-[var(--aws-text-secondary)]">
                          .{zone.domain_name}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--aws-text-muted)]">
                        Keep blank to create a record for the root domain. Resolved:{" "}
                        <span className="font-mono-tech font-semibold text-[var(--aws-text-primary)]">
                          {resolvedFqdn}
                        </span>
                      </p>
                    </div>

                    {/* Record type */}
                    <Select
                      label="Record type"
                      value={rec.recordType}
                      onChange={(e) => {
                        const nextType = e.target.value as DnsRecordType;
                        updateRecord(rec.key, (r) => ({
                          ...r,
                          recordType: nextType,
                          simpleTextarea: "",
                          draft: createInitialDraft(nextType),
                          error: undefined,
                        }));
                      }}
                      options={SUPPORTED_RECORD_TYPES.map((t) => ({
                        value: t,
                        label: RECORD_TYPE_META[t].label,
                      }))}
                    />
                  </div>

                  {isApexCname ? (
                    <div className="flex items-start gap-2 rounded-[6px] border border-[var(--aws-status-warning)] bg-[var(--aws-status-warning-bg)] px-3 py-2 text-[12px]">
                      <TriangleAlert
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-status-warning)]"
                        aria-hidden="true"
                      />
                      <span>
                        CNAME records are not allowed at the zone apex (
                        <span className="font-mono-tech">{zone.domain_name}</span>). Enter a
                        subdomain prefix such as <span className="font-mono-tech">www</span>.
                      </span>
                    </div>
                  ) : null}

                  {/* Read-only Alias toggle indicator matching Route 53 layout */}
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={false}
                      disabled
                      title="Alias targets to live AWS infrastructure are disabled in local sandbox."
                      className="relative inline-flex h-5 w-9 shrink-0 cursor-not-allowed items-center rounded-full border border-[var(--aws-border-input)] bg-[var(--aws-surface-alt)] opacity-60"
                    >
                      <span className="ml-0.5 inline-block h-3.5 w-3.5 rounded-full bg-[var(--aws-text-muted)]" />
                    </button>
                    <span className="text-[13px] font-semibold text-[var(--aws-text-primary)]">
                      Alias
                    </span>
                    <Badge tone="neutral">Direct values only (local sandbox)</Badge>
                  </div>

                  {/* Value input(s) */}
                  {rec.recordType === "MX" ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-bold text-[var(--aws-text-primary)]">
                          Value (MX priority &amp; mail servers)
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            updateRecord(rec.key, (r) => ({
                              ...r,
                              draft: {
                                ...r.draft,
                                mxRows: [...r.draft.mxRows, { priority: "20", exchange: "" }],
                              },
                            }))
                          }
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add value</span>
                        </Button>
                      </div>
                      {rec.draft.mxRows.map((row, rIdx) => (
                        <div key={rIdx} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-end">
                          <div className="sm:col-span-3">
                            <Input
                              label={rIdx === 0 ? "Priority" : undefined}
                              type="number"
                              value={row.priority}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateRecord(rec.key, (r) => ({
                                  ...r,
                                  draft: {
                                    ...r.draft,
                                    mxRows: r.draft.mxRows.map((item, i) =>
                                      i === rIdx ? { ...item, priority: val } : item
                                    ),
                                  },
                                }));
                              }}
                              monospace
                            />
                          </div>
                          <div className={rec.draft.mxRows.length > 1 ? "sm:col-span-8" : "sm:col-span-9"}>
                            <Input
                              label={rIdx === 0 ? "Mail server" : undefined}
                              placeholder="mail.example.com"
                              value={row.exchange}
                              error={validateLiveValue("MX", row.exchange)}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateRecord(rec.key, (r) => ({
                                  ...r,
                                  draft: {
                                    ...r.draft,
                                    mxRows: r.draft.mxRows.map((item, i) =>
                                      i === rIdx ? { ...item, exchange: val } : item
                                    ),
                                  },
                                }));
                              }}
                              monospace
                            />
                          </div>
                          {rec.draft.mxRows.length > 1 ? (
                            <div className="sm:col-span-1 flex justify-end">
                              <button
                                type="button"
                                aria-label={`Remove MX value ${rIdx + 1}`}
                                onClick={() =>
                                  updateRecord(rec.key, (r) => ({
                                    ...r,
                                    draft: {
                                      ...r.draft,
                                      mxRows: r.draft.mxRows.filter((_, i) => i !== rIdx),
                                    },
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
                  ) : rec.recordType === "SRV" ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-bold text-[var(--aws-text-primary)]">
                          Value (SRV priority, weight, port, target)
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            updateRecord(rec.key, (r) => ({
                              ...r,
                              draft: {
                                ...r.draft,
                                srvRows: [
                                  ...r.draft.srvRows,
                                  { priority: "10", weight: "5", port: "443", target: "" },
                                ],
                              },
                            }))
                          }
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add value</span>
                        </Button>
                      </div>
                      {rec.draft.srvRows.map((row, rIdx) => (
                        <div key={rIdx} className="grid grid-cols-2 gap-2 sm:grid-cols-12 items-end">
                          <div className="sm:col-span-2">
                            <Input
                              label={rIdx === 0 ? "Priority" : undefined}
                              type="number"
                              value={row.priority}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateRecord(rec.key, (r) => ({
                                  ...r,
                                  draft: {
                                    ...r.draft,
                                    srvRows: r.draft.srvRows.map((item, i) =>
                                      i === rIdx ? { ...item, priority: val } : item
                                    ),
                                  },
                                }));
                              }}
                              monospace
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Input
                              label={rIdx === 0 ? "Weight" : undefined}
                              type="number"
                              value={row.weight}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateRecord(rec.key, (r) => ({
                                  ...r,
                                  draft: {
                                    ...r.draft,
                                    srvRows: r.draft.srvRows.map((item, i) =>
                                      i === rIdx ? { ...item, weight: val } : item
                                    ),
                                  },
                                }));
                              }}
                              monospace
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <Input
                              label={rIdx === 0 ? "Port" : undefined}
                              type="number"
                              value={row.port}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateRecord(rec.key, (r) => ({
                                  ...r,
                                  draft: {
                                    ...r.draft,
                                    srvRows: r.draft.srvRows.map((item, i) =>
                                      i === rIdx ? { ...item, port: val } : item
                                    ),
                                  },
                                }));
                              }}
                              monospace
                            />
                          </div>
                          <div className={rec.draft.srvRows.length > 1 ? "col-span-2 sm:col-span-5" : "col-span-2 sm:col-span-6"}>
                            <Input
                              label={rIdx === 0 ? "Target host" : undefined}
                              placeholder="sip.example.com"
                              value={row.target}
                              error={validateLiveValue("SRV", row.target)}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateRecord(rec.key, (r) => ({
                                  ...r,
                                  draft: {
                                    ...r.draft,
                                    srvRows: r.draft.srvRows.map((item, i) =>
                                      i === rIdx ? { ...item, target: val } : item
                                    ),
                                  },
                                }));
                              }}
                              monospace
                            />
                          </div>
                          {rec.draft.srvRows.length > 1 ? (
                            <div className="col-span-2 sm:col-span-1 flex justify-end">
                              <button
                                type="button"
                                aria-label={`Remove SRV value ${rIdx + 1}`}
                                onClick={() =>
                                  updateRecord(rec.key, (r) => ({
                                    ...r,
                                    draft: {
                                      ...r.draft,
                                      srvRows: r.draft.srvRows.filter((_, i) => i !== rIdx),
                                    },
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
                  ) : rec.recordType === "CAA" ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-bold text-[var(--aws-text-primary)]">
                          Value (CAA flags, tag, value)
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            updateRecord(rec.key, (r) => ({
                              ...r,
                              draft: {
                                ...r.draft,
                                caaRows: [
                                  ...r.draft.caaRows,
                                  { flags: "0", tag: "issue", value: "" },
                                ],
                              },
                            }))
                          }
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add value</span>
                        </Button>
                      </div>
                      {rec.draft.caaRows.map((row, rIdx) => (
                        <div key={rIdx} className="grid grid-cols-2 gap-2 sm:grid-cols-12 items-end">
                          <div className="sm:col-span-2">
                            <Input
                              label={rIdx === 0 ? "Flags" : undefined}
                              type="number"
                              value={row.flags}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateRecord(rec.key, (r) => ({
                                  ...r,
                                  draft: {
                                    ...r.draft,
                                    caaRows: r.draft.caaRows.map((item, i) =>
                                      i === rIdx ? { ...item, flags: val } : item
                                    ),
                                  },
                                }));
                              }}
                              monospace
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <Select
                              label={rIdx === 0 ? "Tag" : undefined}
                              value={row.tag}
                              options={CAA_TAG_OPTIONS}
                              onChange={(e) => {
                                const val = e.target.value as CaaRow["tag"];
                                updateRecord(rec.key, (r) => ({
                                  ...r,
                                  draft: {
                                    ...r.draft,
                                    caaRows: r.draft.caaRows.map((item, i) =>
                                      i === rIdx ? { ...item, tag: val } : item
                                    ),
                                  },
                                }));
                              }}
                            />
                          </div>
                          <div className={rec.draft.caaRows.length > 1 ? "col-span-2 sm:col-span-6" : "col-span-2 sm:col-span-7"}>
                            <Input
                              label={rIdx === 0 ? "CA domain / iodef" : undefined}
                              placeholder="letsencrypt.org"
                              value={row.value}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateRecord(rec.key, (r) => ({
                                  ...r,
                                  draft: {
                                    ...r.draft,
                                    caaRows: r.draft.caaRows.map((item, i) =>
                                      i === rIdx ? { ...item, value: val } : item
                                    ),
                                  },
                                }));
                              }}
                              monospace
                            />
                          </div>
                          {rec.draft.caaRows.length > 1 ? (
                            <div className="col-span-2 sm:col-span-1 flex justify-end">
                              <button
                                type="button"
                                aria-label={`Remove CAA value ${rIdx + 1}`}
                                onClick={() =>
                                  updateRecord(rec.key, (r) => ({
                                    ...r,
                                    draft: {
                                      ...r.draft,
                                      caaRows: r.draft.caaRows.filter((_, i) => i !== rIdx),
                                    },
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
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`${rec.key}-value`}
                        className="text-[13px] font-bold text-[var(--aws-text-primary)]"
                      >
                        Value
                      </label>
                      <textarea
                        id={`${rec.key}-value`}
                        rows={3}
                        value={rec.simpleTextarea}
                        onChange={(e) =>
                          updateRecord(rec.key, (r) => ({ ...r, simpleTextarea: e.target.value }))
                        }
                        placeholder={typeMeta.placeholder}
                        className={cn(
                          "font-mono-tech w-full rounded-[6px] border bg-[var(--aws-surface-bg)] px-3 py-2 text-[13px] text-[var(--aws-text-primary)] placeholder:italic placeholder:text-[var(--aws-text-muted)] focus-visible:outline-2 focus-visible:outline-[var(--aws-primary)]",
                          firstLineError
                            ? "border-[var(--aws-status-danger)]"
                            : "border-[var(--aws-border-input)]"
                        )}
                      />
                      <p className="text-[11px] text-[var(--aws-text-muted)]">
                        {rec.recordType === "CNAME"
                          ? "Enter a single target hostname."
                          : "Enter multiple values on separate lines."}
                      </p>
                      {firstLineError ? (
                        <p className="text-[12px] font-medium text-[var(--aws-status-danger)]">
                          {firstLineError}
                        </p>
                      ) : null}
                    </div>
                  )}

                  {/* TTL (seconds) + Routing policy */}
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`${rec.key}-ttl`}
                        className="text-[13px] font-bold text-[var(--aws-text-primary)]"
                      >
                        TTL (seconds)
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          id={`${rec.key}-ttl`}
                          type="number"
                          min={0}
                          max={2147483647}
                          value={rec.ttlSeconds}
                          onChange={(e) =>
                            updateRecord(rec.key, (r) => ({ ...r, ttlSeconds: e.target.value }))
                          }
                          className="font-mono-tech h-8 min-w-[140px] flex-1 rounded-[6px] border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] px-2.5 text-[13px] text-[var(--aws-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--aws-primary)]"
                        />
                        <div className="flex items-center gap-1.5">
                          {TTL_QUICK_PILLS.map((pill) => (
                            <button
                              key={pill.label}
                              type="button"
                              onClick={() =>
                                updateRecord(rec.key, (r) => ({ ...r, ttlSeconds: pill.seconds }))
                              }
                              className={cn(
                                "h-8 cursor-pointer rounded-full border px-3.5 text-[12px] font-bold transition-colors",
                                rec.ttlSeconds === pill.seconds
                                  ? "border-[var(--aws-primary)] bg-[var(--aws-status-info-bg)] text-[var(--aws-primary)]"
                                  : "border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] text-[var(--aws-text-primary)] hover:bg-[var(--aws-surface-alt)]"
                              )}
                            >
                              {pill.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <p className="text-[11px] text-[var(--aws-text-muted)]">
                        Standard range: 0 to 172800 seconds (2 days).
                      </p>
                    </div>

                    <Select
                      label="Routing policy"
                      value="SIMPLE"
                      disabled
                      options={[{ value: "SIMPLE", label: "Simple routing" }]}
                      hint="Simple routing returns the configured record values directly."
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex justify-end border-t border-[var(--aws-border-subtle)] pt-4">
            <Button
              variant="outline"
              onClick={() =>
                setRecords((prev) => [...prev, createEmptyStagedRecord(prev.length + 1)])
              }
            >
              Add another record
            </Button>
          </div>
        </section>

        <div className="flex items-center justify-end gap-3">
          <Link href={`/hosted-zones/${zoneId}`}>
            <Button variant="link" disabled={submitting}>
              Cancel
            </Button>
          </Link>
          <Button type="submit" variant="aws" loading={submitting} loadingText="Creating…">
            Create records
          </Button>
        </div>
      </form>
    </div>
  );
}
