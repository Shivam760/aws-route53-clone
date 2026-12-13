export const SUPPORTED_RECORD_TYPES = [
  "A",
  "AAAA",
  "CNAME",
  "TXT",
  "MX",
  "NS",
  "PTR",
  "SRV",
  "CAA",
] as const;

export type DnsRecordType = (typeof SUPPORTED_RECORD_TYPES)[number];
export type RoutingPolicy = "SIMPLE";

export interface DnsRecord {
  id: string;
  hosted_zone_id: string;
  name: string;
  record_type: DnsRecordType;
  ttl: number;
  routing_policy: RoutingPolicy;
  values: string[];
  is_system_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface DnsRecordCreatePayload {
  name: string;
  record_type: DnsRecordType;
  ttl: number;
  values: string[];
  routing_policy?: RoutingPolicy;
}

export interface DnsRecordUpdatePayload {
  name?: string;
  ttl?: number;
  values?: string[];
}
