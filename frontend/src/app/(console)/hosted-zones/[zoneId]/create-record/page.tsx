import { QuickCreateRecordView } from "@/components/dns-records/QuickCreateRecordView";

export default async function QuickCreateRecordPage({
  params,
}: {
  params: Promise<{ zoneId: string }>;
}) {
  const { zoneId } = await params;
  return <QuickCreateRecordView zoneId={zoneId} />;
}
