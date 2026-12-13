import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import type { PaginatedResponse } from "@/types/api";

export interface AuditLogItem {
  id: string;
  action: string;
  resource_type: string;
  resource_id: string;
  summary: string;
  created_at: string;
}

export function useAuditLogs(params: { search?: string; page?: number; page_size?: number }) {
  return useQuery({
    queryKey: ["audit-logs", params],
    queryFn: ({ signal }) =>
      apiClient.get<PaginatedResponse<AuditLogItem>>(
        "/audit-logs",
        {
          search: params.search || undefined,
          page: params.page ?? 1,
          page_size: params.page_size ?? 10,
        },
        signal
      ),
  });
}
