import { Suspense } from "react";
import { HostedZonesTable } from "@/components/hosted-zones/HostedZonesTable";

export default function HostedZonesPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-[8px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-6 text-[13px] text-[var(--aws-text-muted)]">
          Loading hosted zones…
        </div>
      }
    >
      <HostedZonesTable />
    </Suspense>
  );
}
