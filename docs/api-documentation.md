# REST API Documentation (`/api/v1`)

> **Backend Framework:** FastAPI (OpenAPI 3.1 auto-generated at `/docs` and `/openapi.json`)  
> **Base Path:** `/api/v1`  
> **Content-Type:** `application/json` (except BIND text export `text/plain`)  
> **Naming Convention:** `snake_case` across all JSON request and response fields

---

## 1. Global Conventions & Error Envelope

### 1.1 Authentication Transport
- **Browser Clients (via Next.js same-origin proxy):** `HttpOnly`, `SameSite=Lax`, `Path=/` cookie named `r53_session`.
- **Direct API / CLI Clients:** `Authorization: Bearer <token>` header is accepted interchangeably with the session cookie.

### 1.2 Standard Error Envelope
All `4xx` and `5xx` errors return a unified structured envelope:

```json
{
  "error": {
    "code": "DNS_VALIDATION_ERROR",
    "message": "Invalid IPv4 address '999.1.1.1' for record type A.",
    "details": [
      {
        "field": "values[0]",
        "reason": "Must be a valid IPv4 address (e.g., 192.0.2.1)."
      }
    ]
  },
  "request_id": "req_8f92c1b04a3d"
}
```

### 1.3 Standard HTTP Status Codes
| Status | Code Example | Meaning |
|---|---|---|
| `200 OK` | — | Successful read, update, export, or bulk action |
| `201 Created` | — | Resource created (`HostedZone`, `DnsRecord`) |
| `204 No Content` | — | Resource deleted successfully |
| `400 Bad Request` | `SYSTEM_RECORD_PROTECTED` | Action requires explicit confirmation flag or malformed query |
| `401 Unauthorized` | `SESSION_INVALID` | Missing, expired, or revoked session |
| `403 Forbidden` | `ACCOUNT_ACCESS_DENIED` | Resource belongs to another AWS account |
| `404 Not Found` | `HOSTED_ZONE_NOT_FOUND` | Hosted Zone or DNS Record ID does not exist |
| `409 Conflict` | `DUPLICATE_RRSET` / `APEX_CNAME_CONFLICT` | Duplicate `(name, type)` RRSet, duplicate zone, or apex CNAME violation |
| `422 Unprocessable Entity` | `DNS_VALIDATION_ERROR` | Schema or DNS record syntax validation failed |

---

## 2. Utility & Health Endpoints

### `GET /api/v1/health`
Public liveness and SQLite readiness check.

**Response `200 OK`:**
```json
{
  "status": "ok",
  "service": "route53-clone-api",
  "database": "sqlite:connected",
  "foreign_keys_enabled": true
}
```

---

## 3. Authentication & Mocked AWS Context Endpoints

### `GET /api/v1/auth/mock-context`
Public endpoint providing non-sensitive demo metadata for the AWS Sign-In screen (pre-seeded sandbox account alias and demo user hints).

**Response `200 OK`:**
```json
{
  "sandbox_account": {
    "account_id": "123456789012",
    "account_alias": "acme-prod-dns"
  },
  "demo_credentials": [
    {
      "principal_type": "IAM_USER",
      "account_identifier": "acme-prod-dns",
      "username": "dns-admin",
      "password": "Route53DemoUser!"
    },
    {
      "principal_type": "ROOT",
      "email": "root@acme-cloud.io",
      "password": "Route53DemoRoot!"
    }
  ]
}
```

### `POST /api/v1/auth/login`
Authenticates a mocked IAM User or Root User, inserts a persistent row in `user_sessions`, and sets the `r53_session` `HttpOnly` cookie.

**Request Body:**
```json
{
  "principal_type": "IAM_USER",
  "account_identifier": "acme-prod-dns",
  "username_or_email": "dns-admin",
  "password": "Route53DemoUser!"
}
```
> For `principal_type = "ROOT"`, `account_identifier` is optional and `username_or_email` matches the Root user email (`root@acme-cloud.io`).

**Response `200 OK` (`Set-Cookie: r53_session=...; HttpOnly; SameSite=Lax; Path=/`):**
```json
{
  "user": {
    "id": "u_812a9e44",
    "username": "dns-admin",
    "email": "admin@acme-cloud.io",
    "display_name": "DNS Administrator",
    "principal_type": "IAM_USER",
    "arn": "arn:aws:iam::123456789012:user/dns-admin",
    "role_label": "AdministratorAccess (Mocked)"
  },
  "account": {
    "id": "123456789012",
    "account_alias": "acme-prod-dns",
    "organization_id": "o-9a8b7c6d5e",
    "billing_plan": "Enterprise Support (Mocked)"
  },
  "access_token": "r53_live_opaque_token_example",
  "expires_at": "2026-12-19T07:42:30Z"
}
```

### `POST /api/v1/auth/logout` *(Auth Required)*
Marks the current session `revoked_at` in SQLite and clears `r53_session`.

**Response `200 OK`:**
```json
{
  "message": "Signed out of AWS Management Console."
}
```

### `GET /api/v1/auth/me` *(Auth Required)*
Returns the active IAM/Root user, mocked AWS account, and available mocked VPCs (used for Private Hosted Zone forms).

**Response `200 OK`:**
```json
{
  "user": {
    "id": "u_812a9e44",
    "username": "dns-admin",
    "email": "admin@acme-cloud.io",
    "display_name": "DNS Administrator",
    "principal_type": "IAM_USER",
    "arn": "arn:aws:iam::123456789012:user/dns-admin",
    "role_label": "AdministratorAccess (Mocked)"
  },
  "account": {
    "id": "123456789012",
    "account_alias": "acme-prod-dns",
    "organization_id": "o-9a8b7c6d5e",
    "billing_plan": "Enterprise Support (Mocked)"
  },
  "available_vpcs": [
    {
      "id": "vpc-0a1b2c3d4e5f67890",
      "region": "us-east-1",
      "name": "prod-core-vpc",
      "cidr_block": "10.20.0.0/16"
    },
    {
      "id": "vpc-0f9e8d7c6b5a43210",
      "region": "us-west-2",
      "name": "staging-eks-vpc",
      "cidr_block": "10.40.0.0/16"
    }
  ]
}
```

---

## 4. Hosted Zones Endpoints *(Auth Required)*

### `GET /api/v1/hosted-zones`
Lists Hosted Zones owned by the authenticated account with search, type filter, sorting, and pagination.

**Query Parameters:**
- `search` (`string`, optional): Case-insensitive substring match on `domain_name`, `id`, or `comment`.
- `zone_type` (`PUBLIC | PRIVATE`, optional): Filter by zone type.
- `sort_by` (`domain_name | zone_type | record_count | created_at`, default `created_at`).
- `sort_order` (`asc | desc`, default `desc`).
- `page` (`int >= 1`, default `1`).
- `page_size` (`int in [10, 25, 50, 100]`, default `25`).

**Response `200 OK`:**
```json
{
  "items": [
    {
      "id": "Z04829103ABC12DEF",
      "domain_name": "acme-cloud.io",
      "zone_type": "PUBLIC",
      "comment": "Primary production external DNS zone",
      "vpc": null,
      "name_servers": [
        "ns-204.awsdns-25.com",
        "ns-891.awsdns-47.net",
        "ns-1420.awsdns-49.org",
        "ns-1892.awsdns-44.co.uk"
      ],
      "record_count": 15,
      "created_at": "2026-12-01T10:15:00Z",
      "updated_at": "2026-12-10T14:22:00Z"
    }
  ],
  "total": 4,
  "page": 1,
  "page_size": 25,
  "total_pages": 1
}
```

### `POST /api/v1/hosted-zones`
Creates a Hosted Zone, generates 4 Route 53 nameservers, and automatically creates an apex `NS` record (`is_system_default = true`, TTL `172800`).

**Request Body:**
```json
{
  "domain_name": "payments.acme-cloud.io",
  "zone_type": "PRIVATE",
  "comment": "Internal payments microservice discovery",
  "vpc_id": "vpc-0a1b2c3d4e5f67890"
}
```
> **Validation Rules:**
> - `domain_name`: Valid FQDN (`1..253` chars, normalized lowercase, trailing dot stripped).
> - `zone_type`: `"PUBLIC"` or `"PRIVATE"`.
> - `vpc_id`: Required when `zone_type == "PRIVATE"` (must exist in `mock_vpcs`); ignored/must be null when `zone_type == "PUBLIC"`.
> - `comment`: Max 256 characters.

**Response `201 Created`:** Returns the newly created Hosted Zone object (same shape as item above, `record_count: 1`).

### `GET /api/v1/hosted-zones/{zone_id}`
Retrieves full metadata for a single Hosted Zone.

**Response `200 OK`:** Returns Hosted Zone object plus `caller_reference` and `account_id`.  
**Response `404 Not Found`:** `HOSTED_ZONE_NOT_FOUND`.

### `PATCH /api/v1/hosted-zones/{zone_id}`
Updates mutable Hosted Zone properties (`comment` and, for `PRIVATE` zones, `vpc_id`). `domain_name` and `zone_type` are immutable matching AWS Route 53.

**Request Body:**
```json
{
  "comment": "Updated external DNS description",
  "vpc_id": null
}
```

**Response `200 OK`:** Returns updated Hosted Zone object.

### `DELETE /api/v1/hosted-zones/{zone_id}`
Deletes a Hosted Zone and atomically cascades deletion of all child `dns_records` and `dns_record_values`.

**Response `204 No Content`**

### `POST /api/v1/hosted-zones/bulk-delete` *(Bonus)*
Deletes multiple Hosted Zones in one atomic transaction.

**Request Body:**
```json
{
  "zone_ids": ["Z04829103ABC12DEF", "Z099112233XYZ99AB"]
}
```

**Response `200 OK`:**
```json
{
  "deleted_count": 2,
  "deleted_ids": ["Z04829103ABC12DEF", "Z099112233XYZ99AB"]
}
```

### `GET /api/v1/hosted-zones/{zone_id}/export` *(Bonus)*
Exports a Hosted Zone and all its DNS records.
- Query param: `format=json` (default) or `format=bind`.
- `format=json`: returns structured JSON with zone metadata + records array (`Content-Disposition: attachment; filename="<domain>.json"`).
- `format=bind`: returns standard BIND zone file (`$ORIGIN`, `$TTL`, RR lines) with `Content-Type: text/plain` (`Content-Disposition: attachment; filename="<domain>.zone"`).

### `POST /api/v1/hosted-zones/{zone_id}/import-bind` *(Bonus)*
Parses an uploaded or pasted BIND zone file snippet and creates records inside `{zone_id}`.

**Request Body:**
```json
{
  "bind_content": "$ORIGIN acme-cloud.io.\n$TTL 300\nwww IN A 192.0.2.50\napi IN A 192.0.2.51",
  "conflict_strategy": "skip",
  "dry_run": true
}
```
> `conflict_strategy`: `"skip"` (skip existing `(name, type)` RRSets) or `"overwrite"` (replace values/TTL of matching RRSet). `dry_run: true` returns preview items and line errors without writing to SQLite; `dry_run: false` rejects invalid files with `422 BIND_IMPORT_VALIDATION_ERROR` or commits atomically.

**Response `200 OK`:**
```json
{
  "dry_run": true,
  "can_import": true,
  "created_count": 2,
  "updated_count": 0,
  "skipped_count": 0,
  "preview_items": [
    {
      "name": "www.acme-cloud.io",
      "record_type": "A",
      "ttl": 300,
      "values": ["192.0.2.50"],
      "action": "create"
    }
  ],
  "errors": []
}
```

---

## 5. DNS Records Endpoints *(Auth Required)*

### `GET /api/v1/hosted-zones/{zone_id}/records`
Lists DNS records inside a Hosted Zone with search, record type filter, sorting, and pagination.

**Query Parameters:**
- `search` (`string`, optional): Case-insensitive substring match against `name`, `record_type`, or any value in `dns_record_values`.
- `record_type` (`A | AAAA | CNAME | TXT | MX | NS | PTR | SRV | CAA`, optional).
- `sort_by` (`name | record_type | ttl | created_at`, default `name`).
- `sort_order` (`asc | desc`, default `asc`).
- `page` (`int >= 1`, default `1`).
- `page_size` (`int in [10, 25, 50, 100]`, default `25`).

**Response `200 OK`:**
```json
{
  "items": [
    {
      "id": "rec_9c12ab34ef56",
      "hosted_zone_id": "Z04829103ABC12DEF",
      "name": "api.acme-cloud.io",
      "record_type": "A",
      "ttl": 300,
      "routing_policy": "SIMPLE",
      "values": ["192.0.2.10", "192.0.2.11"],
      "is_system_default": false,
      "created_at": "2026-12-01T10:16:00Z",
      "updated_at": "2026-12-01T10:16:00Z"
    }
  ],
  "total": 15,
  "page": 1,
  "page_size": 25,
  "total_pages": 1
}
```

### `POST /api/v1/hosted-zones/{zone_id}/records`
Creates a DNS record set inside `{zone_id}`.

**Request Body:**
```json
{
  "name": "api",
  "record_type": "A",
  "ttl": 300,
  "values": ["192.0.2.10", "192.0.2.11"],
  "routing_policy": "SIMPLE"
}
```
> **Name Normalization:**
> - `""` or `"@"` or `"acme-cloud.io"` -> `"acme-cloud.io"` (zone apex)
> - `"api"` -> `"api.acme-cloud.io"`
> - `"api.acme-cloud.io."` -> `"api.acme-cloud.io"`
> - `"api.otherdomain.com"` -> `422 Unprocessable Entity` (`DNS_NAME_OUTSIDE_ZONE`)

**Response `201 Created`:** Returns created DNS record object.

### `GET /api/v1/hosted-zones/{zone_id}/records/{record_id}`
Retrieves a single DNS record object.

### `PATCH /api/v1/hosted-zones/{zone_id}/records/{record_id}`
Updates an existing DNS record's `name`, `ttl`, or `values` (validating record type syntax and checking RRSet uniqueness if `name` changes).

**Request Body (all fields optional, at least one provided):**
```json
{
  "name": "api.acme-cloud.io",
  "ttl": 60,
  "values": ["192.0.2.25"]
}
```

**Response `200 OK`:** Returns updated DNS record object.

### `DELETE /api/v1/hosted-zones/{zone_id}/records/{record_id}`
Deletes a DNS record. If `is_system_default == true`, requires query parameter `?confirm_system_default=true`; otherwise returns `400 SYSTEM_RECORD_PROTECTED`.

**Response `204 No Content`**

### `POST /api/v1/hosted-zones/{zone_id}/records/bulk-delete` *(Bonus)*
Deletes multiple DNS records inside `{zone_id}` in one transaction.

**Request Body:**
```json
{
  "record_ids": ["rec_1", "rec_2"],
  "confirm_system_default": false
}
```

**Response `200 OK`:**
```json
{
  "deleted_count": 2,
  "deleted_ids": ["rec_1", "rec_2"]
}
```

### `POST /api/v1/hosted-zones/{zone_id}/records/bulk-ttl` *(Bonus)*
Updates the TTL of multiple DNS records inside `{zone_id}` in one transaction.

**Request Body:**
```json
{
  "record_ids": ["rec_1", "rec_2"],
  "ttl": 60
}
```

**Response `200 OK`:**
```json
{
  "updated_count": 2,
  "updated_ids": ["rec_1", "rec_2"]
}
```

---

## 5A. Audit Logs *(Auth Required)*

### `GET /api/v1/audit-logs`
Returns paginated console activity entries persisted in SQLite (`audit_logs`) for the authenticated AWS account, newest first.

**Query Parameters:**
- `search` *(optional)*: Case-insensitive filter across `action`, `resource_type`, `resource_id`, and `summary`
- `page` *(default: `1`)*, `page_size` *(default: `20`, max `100`)*

---

## 5B. Health Checks & Traffic Policies *(Auth Required, Software Simulation)*

### `GET /api/v1/health-checks`, `POST /api/v1/health-checks`, `PATCH /api/v1/health-checks/{check_id}`, `DELETE /api/v1/health-checks/{check_id}`
SQLite-persisted CRUD and status simulation (`HEALTHY` / `UNHEALTHY`) for `HTTP`, `HTTPS`, and `TCP` endpoint monitors without live network probing.

### `GET /api/v1/traffic-policies`, `POST /api/v1/traffic-policies`, `PATCH /api/v1/traffic-policies/{policy_id}`, `DELETE /api/v1/traffic-policies/{policy_id}`
SQLite-persisted CRUD and automatic version incrementing for JSON routing policy documents (`SIMPLE`, `WEIGHTED`, `LATENCY`, `FAILOVER`, `GEOLOCATION`).

---

## 6. Per-Type DNS Record Validation Reference

| Type | Expected Value Format | Valid Example | Validation Rules & Conflicts |
|---|---|---|---|
| `A` | IPv4 address | `192.0.2.1` | 1..N valid IPv4 addresses via `ipaddress.IPv4Address`; no duplicates in `values`. |
| `AAAA` | IPv6 address | `2001:db8::1` | 1..N valid IPv6 addresses via `ipaddress.IPv6Address`; canonicalized or validated cleanly. |
| `CNAME` | Target hostname | `cdn.acme-cloud.net` | Exactly 1 value; valid hostname; **409 Conflict** if placed at zone apex (`name == domain_name`). |
| `TXT` | Arbitrary text string | `"v=spf1 include:_spf.acme.io ~all"` | 1..N non-empty strings, max 4096 chars per line; quotes auto-normalized/preserved cleanly. |
| `MX` | `<priority> <hostname>` | `10 mail.acme-cloud.io` | Priority `0..65535` + valid mail server hostname. |
| `NS` | Nameserver hostname | `ns-204.awsdns-25.com` | 1..N valid nameserver hostnames. |
| `PTR` | Pointer hostname | `web01.acme-cloud.io` | 1..N valid target hostnames. |
| `SRV` | `<pri> <weight> <port> <target>` | `10 5 5060 sip.acme-cloud.io` | Priority `0..65535`, Weight `0..65535`, Port `0..65535`, valid target hostname. |
| `CAA` | `<flags> <tag> "<value>"` | `0 issue "letsencrypt.org"` | Flags `0..255`, tag in `{issue, issuewild, iodef}`, non-empty quoted value. |
