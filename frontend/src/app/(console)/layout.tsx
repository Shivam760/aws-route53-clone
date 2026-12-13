"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { ConsoleShell } from "@/components/layout/ConsoleShell";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { AuthProvider, useAuth } from "@/features/auth/AuthProvider";

function ProtectedConsoleGate({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated, authError, retryAuth } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--aws-canvas-bg)] text-[13px] text-[var(--aws-text-secondary)]">
        Verifying AWS console session…
      </div>
    );
  }

  if (authError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--aws-canvas-bg)] p-4">
        <div className="w-full max-w-md">
          <Container title="Session verification error">
            <div className="flex flex-col gap-4 text-[13px]">
              <div className="flex items-start gap-2 text-[var(--aws-status-danger)]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{authError}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="primary" size="sm" onClick={retryAuth}>
                  Retry
                </Button>
                <Link
                  href="/login"
                  className="text-[13px] font-semibold text-[var(--aws-primary)] hover:underline"
                >
                  Return to Sign in
                </Link>
              </div>
            </div>
          </Container>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return <ConsoleShell>{children}</ConsoleShell>;
}

export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <ProtectedConsoleGate>{children}</ProtectedConsoleGate>
    </AuthProvider>
  );
}
