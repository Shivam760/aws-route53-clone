import { describe, expect, it } from "vitest";
import {
  createInitialDraft,
  extractSubdomainPrefix,
  serializeDraftValues,
  validateLiveValue,
} from "@/features/dns-records/validation";

describe("DNS record draft serialization and helpers", () => {
  it("extracts subdomain prefixes cleanly from FQDNs", () => {
    expect(extractSubdomainPrefix("acme-cloud.io", "acme-cloud.io")).toBe("");
    expect(extractSubdomainPrefix("api.acme-cloud.io", "acme-cloud.io")).toBe("api");
    expect(extractSubdomainPrefix("_sip._tcp.acme-cloud.io.", "acme-cloud.io")).toBe("_sip._tcp");
  });

  it("validates and serializes A, MX, SRV, and CAA structured rows", () => {
    const aDraft = createInitialDraft("A", ["192.0.2.10", "192.0.2.11"]);
    expect(serializeDraftValues("A", aDraft)).toEqual({
      values: ["192.0.2.10", "192.0.2.11"],
    });

    const badADraft = createInitialDraft("A", ["999.0.0.1"]);
    expect(serializeDraftValues("A", badADraft).error).toContain("not a valid IPv4 address");

    const mxDraft = createInitialDraft("MX", ["10 mail1.acme-cloud.io"]);
    expect(serializeDraftValues("MX", mxDraft)).toEqual({
      values: ["10 mail1.acme-cloud.io"],
    });

    const srvDraft = createInitialDraft("SRV", ["10 5 5060 sip.acme-cloud.io"]);
    expect(serializeDraftValues("SRV", srvDraft)).toEqual({
      values: ["10 5 5060 sip.acme-cloud.io"],
    });

    const caaDraft = createInitialDraft("CAA", ['0 issue "letsencrypt.org"']);
    expect(serializeDraftValues("CAA", caaDraft)).toEqual({
      values: ['0 issue "letsencrypt.org"'],
    });
  });

  it("returns live inline validation hints for malformed A, AAAA, and hostnames", () => {
    expect(validateLiveValue("A", "192.0.2.10")).toBeUndefined();
    expect(validateLiveValue("A", "999.0.0.1")).toContain("valid IPv4");
    expect(validateLiveValue("AAAA", "2001:db8::1")).toBeUndefined();
    expect(validateLiveValue("AAAA", "not-ipv6")).toContain("valid IPv6");
    expect(validateLiveValue("CNAME", "api.acme-cloud.io")).toBeUndefined();
    expect(validateLiveValue("CNAME", "-bad-host!")).toContain("valid DNS hostname");
  });
});
