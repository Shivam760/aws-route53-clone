import type { DnsRecordType } from "@/types/dnsRecord";

export interface RecordTypeMeta {
  type: DnsRecordType;
  label: string;
  placeholder: string;
  hint: string;
}

export const RECORD_TYPE_META: Record<DnsRecordType, RecordTypeMeta> = {
  A: {
    type: "A",
    label: "A – Routes traffic to an IPv4 address",
    placeholder: "192.0.2.1",
    hint: "Enter one IPv4 address per line.",
  },
  AAAA: {
    type: "AAAA",
    label: "AAAA – Routes traffic to an IPv6 address",
    placeholder: "2001:db8:85a3::10",
    hint: "Enter one IPv6 address per line.",
  },
  CNAME: {
    type: "CNAME",
    label: "CNAME – Routes traffic to another domain name",
    placeholder: "edge.example.com",
    hint: "Single target hostname. Cannot be placed at zone apex.",
  },
  TXT: {
    type: "TXT",
    label: "TXT – Used to verify domain ownership and SPF/DMARC",
    placeholder: '"v=spf1 include:_spf.example.com ~all"',
    hint: "Enter one text value per line.",
  },
  MX: {
    type: "MX",
    label: "MX – Routes email to mail servers",
    placeholder: "10 mail.example.com",
    hint: "Format: <priority> <mail-server-hostname> per line.",
  },
  NS: {
    type: "NS",
    label: "NS – Name servers for the hosted zone",
    placeholder: "ns-204.awsdns-25.com",
    hint: "Enter one authoritative nameserver hostname per line.",
  },
  PTR: {
    type: "PTR",
    label: "PTR – Maps an IP address to a domain name",
    placeholder: "api.example.com",
    hint: "Enter target domain hostname.",
  },
  SRV: {
    type: "SRV",
    label: "SRV – Service location record",
    placeholder: "10 5 5060 sip.example.com",
    hint: "Format: <priority> <weight> <port> <target> per line.",
  },
  CAA: {
    type: "CAA",
    label: "CAA – Certification Authority Authorization",
    placeholder: '0 issue "letsencrypt.org"',
    hint: 'Format: <flags> <tag> "<value>" (issue, issuewild, iodef).',
  },
};
