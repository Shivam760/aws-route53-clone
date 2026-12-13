import { Suspense } from "react";
import { RecordsTable } from "@/components/dns-records/RecordsTable";

export default async function HostedZoneDetailPage({
  params,
}: {
  params: Promise<{ zoneId: string }>;
}) {
  const { zoneId } = await params;

  return (
    <Suspense
      fallback={
        <div className="rounded-[8px] border border-[var(--aws-border-default)] bg-[var(--aws-surface-bg)] p-6 text-[13px] text-[var(--aws-text-muted)]">
          Loading hosted zone records…
        </div>
      }
    >
      <RecordsTable zoneId={zoneId} />
    </Suspense>
  );
}
