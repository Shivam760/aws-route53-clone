import type { MockVpc } from "./auth";

export type ZoneType = "PUBLIC" | "PRIVATE";

export interface HostedZone {
  id: string;
  domain_name: string;
  zone_type: ZoneType;
  comment: string;
  vpc: MockVpc | null;
  name_servers: string[];
  record_count: number;
  created_at: string;
  updated_at: string;
}

export interface HostedZoneCreatePayload {
  domain_name: string;
  zone_type: ZoneType;
  comment?: string;
  vpc_id?: string | null;
}

export interface HostedZoneUpdatePayload {
  comment?: string;
  vpc_id?: string | null;
}

export interface BindImportErrorItem {
  line_number: number;
  raw_line: string;
  message: string;
}

export interface BindImportPreviewItem {
  name: string;
  record_type: string;
  ttl: number;
  values: string[];
  action: "create" | "update" | "skip";
}

export interface BindImportResponse {
  dry_run: boolean;
  can_import: boolean;
  created_count: number;
  updated_count: number;
  skipped_count: number;
  preview_items: BindImportPreviewItem[];
  errors: BindImportErrorItem[];
}

