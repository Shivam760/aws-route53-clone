import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import type { PaginatedResponse } from "@/types/api";

export type HealthProtocol = "HTTP" | "HTTPS" | "TCP";
export type HealthStatus = "HEALTHY" | "UNHEALTHY";

export interface HealthCheckItem {
  id: string;
  name: string;
  protocol: HealthProtocol;
  target: string;
  port: number;
  resource_path: string | null;
  request_interval: number;
  failure_threshold: number;
  status: HealthStatus;
  created_at: string;
  updated_at: string;
}

export interface HealthCheckCreatePayload {
  name: string;
  protocol: HealthProtocol;
  target: string;
  port: number;
  resource_path?: string | null;
  request_interval: 10 | 30;
  failure_threshold: number;
  status: HealthStatus;
}

export function useHealthChecks(params: {
  search?: string;
  protocol?: HealthProtocol | "";
  page?: number;
  page_size?: number;
}) {
  return useQuery({
    queryKey: ["health-checks", params],
    queryFn: ({ signal }) =>
      apiClient.get<PaginatedResponse<HealthCheckItem>>(
        "/health-checks",
        {
          search: params.search || undefined,
          protocol: params.protocol || undefined,
          page: params.page ?? 1,
          page_size: params.page_size ?? 25,
        },
        signal
      ),
    placeholderData: keepPreviousData,
  });
}

export function useCreateHealthCheck() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: HealthCheckCreatePayload) =>
      apiClient.post<HealthCheckItem>("/health-checks", payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["health-checks"] }),
        queryClient.invalidateQueries({ queryKey: ["audit-logs"] }),
      ]);
    },
  });
}

export function useUpdateHealthCheck() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<Pick<HealthCheckItem, "name" | "status" | "request_interval" | "failure_threshold">>;
    }) => apiClient.patch<HealthCheckItem>(`/health-checks/${id}`, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["health-checks"] }),
        queryClient.invalidateQueries({ queryKey: ["audit-logs"] }),
      ]);
    },
  });
}

export function useDeleteHealthCheck() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/health-checks/${id}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["health-checks"] }),
        queryClient.invalidateQueries({ queryKey: ["audit-logs"] }),
      ]);
    },
  });
}
