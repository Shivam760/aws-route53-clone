"use client";

import { Suspense, useState } from "react";
import { Info, X } from "lucide-react";
import { AwsPromoPanel } from "@/features/auth/AwsPromoPanel";
import { LoginForm } from "@/features/auth/LoginForm";
import type { PrincipalType } from "@/types/auth";

export function LoginExperience() {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [fillRequest, setFillRequest] = useState<{ type: PrincipalType; nonce: number } | null>(null);

  const triggerIamDemo = () => {
    setFillRequest((prev) => ({
      type: "IAM_USER",
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  };

  return (
    <div className="flex w-full flex-col items-center gap-6">
      {!bannerDismissed ? (
        <div
          role="region"
          aria-label="Sandbox environment notice"
          className="flex w-full max-w-[640px] flex-col gap-3 rounded-[10px] border border-[var(--aws-primary)] bg-[var(--aws-status-info-bg)] px-4 py-3 text-[var(--aws-text-primary)] sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--aws-primary)]"
              aria-hidden="true"
            />
            <div className="text-[13px] leading-snug">
              <p className="font-bold">Route 53 Sandbox environment</p>
              <p className="mt-0.5 text-[12px] text-[var(--aws-text-secondary)]">
                Local DNS control plane backed by SQLite. Use the pre-seeded IAM or Root sandbox
                credentials to sign in without calling live AWS APIs.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
            <button
              type="button"
              onClick={triggerIamDemo}
              className="cursor-pointer whitespace-nowrap rounded-full border border-[var(--aws-border-input)] bg-[var(--aws-surface-bg)] px-3.5 py-1 text-[12px] font-bold text-[var(--aws-text-primary)] transition-colors hover:bg-[var(--aws-surface-alt)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--aws-primary)]"
            >
              Fill IAM demo
            </button>
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={() => setBannerDismissed(true)}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[var(--aws-text-secondary)] hover:bg-black/5 hover:text-[var(--aws-text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      <div className="flex w-full max-w-[934px] flex-col items-center justify-center gap-6 lg:flex-row lg:items-start">
        <Suspense
          fallback={
            <div className="w-full max-w-[340px] rounded-[16px] border border-[#d5dbdb] bg-[var(--aws-surface-bg)] p-6 text-center text-[13px] text-[var(--aws-text-muted)]">
              Loading sign-in form…
            </div>
          }
        >
          <LoginForm externalFillRequest={fillRequest} />
        </Suspense>

        <AwsPromoPanel onFillIamDemo={triggerIamDemo} />
      </div>
    </div>
  );
}
