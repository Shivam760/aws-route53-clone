import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import type { PaginatedResponse } from "@/types/api";
import type {
  DnsRecord,
  DnsRecordCreatePayload,
  DnsRecordType,
  DnsRecordUpdatePayload,
} from "@/types/dnsRecord";
import type { BindImportResponse } from "@/types/hostedZone";

export interface DnsRecordsQueryParams {
  search?: string;
  record_type?: DnsRecordType | "";
  sort_by?: "name" | "record_type" | "ttl" | "created_at";
  sort_order?: "asc" | "desc";
  page?: number;
  page_size?: number;
}

export function useDnsRecords(zoneId: string, params: DnsRecordsQueryParams) {
  return useQuery({
    queryKey: ["dns-records", zoneId, params],
    queryFn: ({ signal }) =>
      apiClient.get<PaginatedResponse<DnsRecord>>(
        `/hosted-zones/${zoneId}/records`,
        {
          search: params.search || undefined,
          record_type: params.record_type || undefined,
          sort_by: params.sort_by ?? "name",
          sort_order: params.sort_order ?? "asc",
          page: params.page ?? 1,
          page_size: params.page_size ?? 25,
        },
        signal
      ),
    enabled: Boolean(zoneId),
    placeholderData: keepPreviousData,
  });
}

export function useCreateDnsRecord(zoneId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: DnsRecordCreatePayload) =>
      apiClient.post<DnsRecord>(`/hosted-zones/${zoneId}/records`, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dns-records", zoneId] }),
        queryClient.invalidateQueries({ queryKey: ["hosted-zone", zoneId] }),
        queryClient.invalidateQueries({ queryKey: ["hosted-zones"] }),
      ]);
    },
  });
}

export function useUpdateDnsRecord(zoneId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      recordId,
      payload,
    }: {
      recordId: string;
      payload: DnsRecordUpdatePayload;
    }) => apiClient.patch<DnsRecord>(`/hosted-zones/${zoneId}/records/${recordId}`, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dns-records", zoneId] }),
        queryClient.invalidateQueries({ queryKey: ["hosted-zone", zoneId] }),
      ]);
    },
  });
}

export function useDeleteDnsRecord(zoneId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      recordId,
      confirmSystemDefault = false,
    }: {
      recordId: string;
      confirmSystemDefault?: boolean;
    }) =>
      apiClient.delete<void>(`/hosted-zones/${zoneId}/records/${recordId}`, {
        confirm_system_default: confirmSystemDefault ? "true" : undefined,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dns-records", zoneId] }),
        queryClient.invalidateQueries({ queryKey: ["hosted-zone", zoneId] }),
        queryClient.invalidateQueries({ queryKey: ["hosted-zones"] }),
      ]);
    },
  });
}

export function useImportBind(zoneId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      bind_content: string;
      conflict_strategy: "skip" | "overwrite";
      dry_run: boolean;
    }) => apiClient.post<BindImportResponse>(`/hosted-zones/${zoneId}/import-bind`, payload),
    onSuccess: async (res) => {
      if (!res.dry_run) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["dns-records", zoneId] }),
          queryClient.invalidateQueries({ queryKey: ["hosted-zone", zoneId] }),
          queryClient.invalidateQueries({ queryKey: ["hosted-zones"] }),
        ]);
      }
    },
  });
}

export function useBulkDeleteDnsRecords(zoneId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { record_ids: string[]; confirm_system_default: boolean }) =>
      apiClient.post<{ deleted_count: number; deleted_ids: string[] }>(
        `/hosted-zones/${zoneId}/records/bulk-delete`,
        payload
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dns-records", zoneId] }),
        queryClient.invalidateQueries({ queryKey: ["hosted-zone", zoneId] }),
        queryClient.invalidateQueries({ queryKey: ["hosted-zones"] }),
      ]);
    },
  });
}

export function useBulkUpdateRecordsTtl(zoneId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { record_ids: string[]; ttl: number }) =>
      apiClient.post<{ updated_count: number; updated_ids: string[] }>(
        `/hosted-zones/${zoneId}/records/bulk-ttl`,
        payload
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["dns-records", zoneId] }),
        queryClient.invalidateQueries({ queryKey: ["hosted-zone", zoneId] }),
      ]);
    },
  });
}

export async function downloadZoneExport(
  zoneId: string,
  domainName: string,
  format: "json" | "bind"
): Promise<void> {
  const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "/api/v1";
  const response = await fetch(`${apiBase}/hosted-zones/${zoneId}/export?format=${format}`, {
    method: "GET",
    credentials: "include",
  });
  if (!response.ok) {
    throw new Error(`Export failed (${response.status})`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${domainName}.${format === "bind" ? "zone" : "json"}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
