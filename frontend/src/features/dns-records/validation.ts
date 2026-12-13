import type { DnsRecordType } from "@/types/dnsRecord";

export interface MxRow {
  priority: string;
  exchange: string;
}

export interface SrvRow {
  priority: string;
  weight: string;
  port: string;
  target: string;
}

export interface CaaRow {
  flags: string;
  tag: "issue" | "issuewild" | "iodef";
  value: string;
}

export interface RecordDraftValues {
  simpleValues: string[];
  mxRows: MxRow[];
  srvRows: SrvRow[];
  caaRows: CaaRow[];
}

export function createInitialDraft(
  recordType: DnsRecordType,
  existingValues?: string[]
): RecordDraftValues {
  const base: RecordDraftValues = {
    simpleValues: [""],
    mxRows: [{ priority: "10", exchange: "" }],
    srvRows: [{ priority: "10", weight: "5", port: "443", target: "" }],
    caaRows: [{ flags: "0", tag: "issue", value: "letsencrypt.org" }],
  };

  if (!existingValues || existingValues.length === 0) {
    return base;
  }

  if (recordType === "MX") {
    base.mxRows = existingValues.map((raw) => {
      const parts = raw.trim().split(/\s+/);
      return {
        priority: parts[0] ?? "10",
        exchange: parts.slice(1).join(" "),
      };
    });
    return base;
  }

  if (recordType === "SRV") {
    base.srvRows = existingValues.map((raw) => {
      const parts = raw.trim().split(/\s+/);
      return {
        priority: parts[0] ?? "10",
        weight: parts[1] ?? "5",
        port: parts[2] ?? "443",
        target: parts.slice(3).join(" "),
      };
    });
    return base;
  }

  if (recordType === "CAA") {
    base.caaRows = existingValues.map((raw) => {
      const match = /^(\d{1,3})\s+(issue|issuewild|iodef)\s+"?([^"]*)"?$/.exec(raw.trim());
      return {
        flags: match?.[1] ?? "0",
        tag: (match?.[2] as CaaRow["tag"]) ?? "issue",
        value: match?.[3] ?? raw,
      };
    });
    return base;
  }

  base.simpleValues = [...existingValues];
  return base;
}

export function serializeDraftValues(
  recordType: DnsRecordType,
  draft: RecordDraftValues
): { values: string[]; error?: string } {
  if (recordType === "MX") {
    const out: string[] = [];
    for (let i = 0; i < draft.mxRows.length; i += 1) {
      const row = draft.mxRows[i]!;
      const pri = Number(row.priority);
      const host = row.exchange.trim();
      if (!Number.isInteger(pri) || pri < 0 || pri > 65535) {
        return { values: [], error: `Row ${i + 1}: Priority must be an integer between 0 and 65535.` };
      }
      if (!host) {
        return { values: [], error: `Row ${i + 1}: Mail server hostname is required.` };
      }
      out.push(`${pri} ${host}`);
    }
    return { values: out };
  }

  if (recordType === "SRV") {
    const out: string[] = [];
    for (let i = 0; i < draft.srvRows.length; i += 1) {
      const row = draft.srvRows[i]!;
      const pri = Number(row.priority);
      const wt = Number(row.weight);
      const port = Number(row.port);
      const target = row.target.trim();
      if (
        !Number.isInteger(pri) ||
        pri < 0 ||
        pri > 65535 ||
        !Number.isInteger(wt) ||
        wt < 0 ||
        wt > 65535 ||
        !Number.isInteger(port) ||
        port < 0 ||
        port > 65535
      ) {
        return {
          values: [],
          error: `Row ${i + 1}: Priority, weight, and port must be integers between 0 and 65535.`,
        };
      }
      if (!target) {
        return { values: [], error: `Row ${i + 1}: Target hostname is required.` };
      }
      out.push(`${pri} ${wt} ${port} ${target}`);
    }
    return { values: out };
  }

  if (recordType === "CAA") {
    const out: string[] = [];
    for (let i = 0; i < draft.caaRows.length; i += 1) {
      const row = draft.caaRows[i]!;
      const flags = Number(row.flags);
      const val = row.value.trim().replace(/^"|"$/g, "");
      if (!Number.isInteger(flags) || flags < 0 || flags > 255) {
        return { values: [], error: `Row ${i + 1}: Flags must be an integer between 0 and 255.` };
      }
      if (!val) {
        return { values: [], error: `Row ${i + 1}: CAA value is required (e.g., letsencrypt.org).` };
      }
      out.push(`${flags} ${row.tag} "${val}"`);
    }
    return { values: out };
  }

  const cleaned = draft.simpleValues.map((v) => v.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return { values: [], error: "Enter at least one record value." };
  }

  if (recordType === "A") {
    const ipv4Re = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
    for (let i = 0; i < cleaned.length; i += 1) {
      if (!ipv4Re.test(cleaned[i]!)) {
        return { values: [], error: `Value ${i + 1}: "${cleaned[i]}" is not a valid IPv4 address.` };
      }
    }
  }

  if (recordType === "AAAA") {
    for (let i = 0; i < cleaned.length; i += 1) {
      if (!cleaned[i]!.includes(":")) {
        return { values: [], error: `Value ${i + 1}: "${cleaned[i]}" is not a valid IPv6 address.` };
      }
    }
  }

  if (recordType === "CNAME" && cleaned.length !== 1) {
    return { values: [], error: "CNAME records require exactly one target hostname." };
  }

  return { values: cleaned };
}

const HOSTNAME_RE =
  /^[a-zA-Z0-9_]([a-zA-Z0-9_-]{0,61}[a-zA-Z0-9_])?(\.[a-zA-Z0-9_]([a-zA-Z0-9_-]{0,61}[a-zA-Z0-9_])?)*\.?$/;
const IPV4_RE = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6_LOOSE_RE = /^[0-9a-fA-F:]+(%[a-zA-Z0-9]+)?$/;

export function validateLiveValue(recordType: DnsRecordType, rawValue: string): string | undefined {
  const val = rawValue.trim();
  if (!val) return undefined;

  if (recordType === "A") {
    if (!IPV4_RE.test(val)) {
      return "Enter a valid IPv4 address (e.g., 192.0.2.10).";
    }
    return undefined;
  }

  if (recordType === "AAAA") {
    if (!val.includes(":") || !IPV6_LOOSE_RE.test(val)) {
      return "Enter a valid IPv6 address (e.g., 2001:db8::1).";
    }
    return undefined;
  }

  if (recordType === "CNAME" || recordType === "NS" || recordType === "PTR" || recordType === "MX" || recordType === "SRV") {
    if (val.length > 253 || !HOSTNAME_RE.test(val)) {
      return "Enter a valid DNS hostname (e.g., target.example.com).";
    }
    return undefined;
  }

  if (recordType === "TXT" && val.length > 4096) {
    return "TXT record value cannot exceed 4096 characters.";
  }

  return undefined;
}

export function extractSubdomainPrefix(fqdn: string, zoneDomain: string): string {
  const cleanFqdn = fqdn.trim().toLowerCase().replace(/\.+$/, "");
  const cleanZone = zoneDomain.trim().toLowerCase().replace(/\.+$/, "");
  if (cleanFqdn === cleanZone) {
    return "";
  }
  const suffix = `.${cleanZone}`;
  if (cleanFqdn.endsWith(suffix)) {
    return cleanFqdn.slice(0, cleanFqdn.length - suffix.length);
  }
  return cleanFqdn;
}
