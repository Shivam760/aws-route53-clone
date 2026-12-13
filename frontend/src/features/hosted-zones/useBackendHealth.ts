import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/apiClient";
import type { HealthResponse } from "@/types/api";

export function useBackendHealth() {
  return useQuery({
    queryKey: ["backend-health"],
    queryFn: ({ signal }) => apiClient.get<HealthResponse>("/health", undefined, signal),
  });
}
