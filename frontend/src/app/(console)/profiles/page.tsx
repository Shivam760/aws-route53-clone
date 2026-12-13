import { ComingSoonPanel } from "@/components/layout/ComingSoonPanel";

export default function ProfilesPage() {
  return (
    <ComingSoonPanel
      title="Route 53 Profiles"
      sectionLabel="Profiles"
      description="Share standard VPC DNS configurations across multiple AWS accounts."
      ctaLabel="Create profile"
      columns={["Profile name", "Profile ID", "Shared resources", "Status"]}
      emptyMessage="Route 53 Profiles are Coming Soon"
      plannedCapabilities={[
        "Bundle Private Hosted Zones, Resolver rules, and DNS Firewall groups",
        "Associate standardized DNS profiles across multiple VPCs",
      ]}
    />
  );
}
