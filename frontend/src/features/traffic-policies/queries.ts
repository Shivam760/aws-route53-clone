import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import type { PaginatedResponse } from "@/types/api";

export type RoutingStrategy = "SIMPLE" | "WEIGHTED" | "LATENCY" | "FAILOVER" | "GEOLOCATION";

export interface TrafficPolicyItem {
  id: string;
  name: string;
  routing_strategy: RoutingStrategy;
  version: number;
  document_json: string;
  comment: string | null;
  created_at: string;
  updated_at: string;
}

export interface TrafficPolicyCreatePayload {
  name: string;
  routing_strategy: RoutingStrategy;
  document_json: string;
  comment?: string | null;
}

export function useTrafficPolicies(params: {
  search?: string;
  routing_strategy?: RoutingStrategy | "";
  page?: number;
  page_size?: number;
}) {
  return useQuery({
    queryKey: ["traffic-policies", params],
    queryFn: ({ signal }) =>
      apiClient.get<PaginatedResponse<TrafficPolicyItem>>(
        "/traffic-policies",
        {
          search: params.search || undefined,
          routing_strategy: params.routing_strategy || undefined,
          page: params.page ?? 1,
          page_size: params.page_size ?? 25,
        },
        signal
      ),
    placeholderData: keepPreviousData,
  });
}

export function useCreateTrafficPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: TrafficPolicyCreatePayload) =>
      apiClient.post<TrafficPolicyItem>("/traffic-policies", payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["traffic-policies"] }),
        queryClient.invalidateQueries({ queryKey: ["audit-logs"] }),
      ]);
    },
  });
}

export function useUpdateTrafficPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<TrafficPolicyCreatePayload>;
    }) => apiClient.patch<TrafficPolicyItem>(`/traffic-policies/${id}`, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["traffic-policies"] }),
        queryClient.invalidateQueries({ queryKey: ["audit-logs"] }),
      ]);
    },
  });
}

export function useDeleteTrafficPolicy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/traffic-policies/${id}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["traffic-policies"] }),
        queryClient.invalidateQueries({ queryKey: ["audit-logs"] }),
      ]);
    },
  });
}
