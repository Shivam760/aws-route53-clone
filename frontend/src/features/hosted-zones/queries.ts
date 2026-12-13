import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import type { PaginatedResponse } from "@/types/api";
import type {
  HostedZone,
  HostedZoneCreatePayload,
  HostedZoneUpdatePayload,
  ZoneType,
} from "@/types/hostedZone";

export interface HostedZonesQueryParams {
  search?: string;
  zone_type?: ZoneType | "";
  sort_by?: "domain_name" | "zone_type" | "record_count" | "created_at";
  sort_order?: "asc" | "desc";
  page?: number;
  page_size?: number;
}

export function useHostedZones(params: HostedZonesQueryParams) {
  return useQuery({
    queryKey: ["hosted-zones", params],
    queryFn: ({ signal }) =>
      apiClient.get<PaginatedResponse<HostedZone>>(
        "/hosted-zones",
        {
          search: params.search || undefined,
          zone_type: params.zone_type || undefined,
          sort_by: params.sort_by ?? "created_at",
          sort_order: params.sort_order ?? "desc",
          page: params.page ?? 1,
          page_size: params.page_size ?? 25,
        },
        signal
      ),
    placeholderData: keepPreviousData,
  });
}

export function useHostedZone(zoneId: string) {
  return useQuery({
    queryKey: ["hosted-zone", zoneId],
    queryFn: ({ signal }) => apiClient.get<HostedZone>(`/hosted-zones/${zoneId}`, undefined, signal),
    enabled: Boolean(zoneId),
  });
}

export function useCreateHostedZone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: HostedZoneCreatePayload) =>
      apiClient.post<HostedZone>("/hosted-zones", payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["hosted-zones"] });
    },
  });
}

export function useUpdateHostedZone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ zoneId, payload }: { zoneId: string; payload: HostedZoneUpdatePayload }) =>
      apiClient.patch<HostedZone>(`/hosted-zones/${zoneId}`, payload),
    onSuccess: async (updated) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["hosted-zones"] }),
        queryClient.invalidateQueries({ queryKey: ["hosted-zone", updated.id] }),
      ]);
    },
  });
}

export function useDeleteHostedZone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (zoneId: string) => apiClient.delete<void>(`/hosted-zones/${zoneId}`),
    onSuccess: async (_data, zoneId) => {
      await queryClient.cancelQueries({ queryKey: ["hosted-zone", zoneId] });
      await queryClient.cancelQueries({ queryKey: ["dns-records", zoneId] });
      queryClient.removeQueries({ queryKey: ["hosted-zone", zoneId] });
      queryClient.removeQueries({ queryKey: ["dns-records", zoneId] });
      await queryClient.invalidateQueries({ queryKey: ["hosted-zones"] });
    },
  });
}
