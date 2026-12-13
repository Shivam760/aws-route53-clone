"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { apiClient, ApiClientError } from "@/lib/apiClient";
import type { AwsAccount, MeResponse, MockVpc, User } from "@/types/auth";

interface AuthContextValue {
  user: User | null;
  account: AwsAccount | null;
  availableVpcs: MockVpc[];
  isLoading: boolean;
  isAuthenticated: boolean;
  authError: string | null;
  retryAuth: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["auth-me"],
    queryFn: ({ signal }) => apiClient.get<MeResponse>("/auth/me", undefined, signal),
    retry: false,
    staleTime: 60_000,
  });

  const isUnauthorized = error instanceof ApiClientError && error.status === 401;

  useEffect(() => {
    if (isUnauthorized) {
      const nextParam =
        pathname && pathname !== "/login" ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/login${nextParam}`);
    }
  }, [isUnauthorized, pathname, router]);

  const logout = useCallback(async () => {
    try {
      await apiClient.post("/auth/logout");
    } finally {
      queryClient.clear();
      router.replace("/login");
    }
  }, [queryClient, router]);

  const retryAuth = useCallback(() => {
    void refetch();
  }, [refetch]);

  const authError = useMemo(() => {
    if (!error || isUnauthorized) return null;
    return error instanceof ApiClientError
      ? error.message
      : "Unable to connect to the Route 53 backend service.";
  }, [error, isUnauthorized]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: data?.user ?? null,
      account: data?.account ?? null,
      availableVpcs: data?.available_vpcs ?? [],
      isLoading,
      isAuthenticated: Boolean(data?.user),
      authError,
      retryAuth,
      logout,
    }),
    [data, isLoading, authError, retryAuth, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
