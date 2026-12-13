# SQLite Database Schema Specification

> **Database Engine:** SQLite 3 (managed via SQLAlchemy 2.x + Alembic)  
> **Critical Runtime Pragmas:** `PRAGMA foreign_keys = ON;`, `PRAGMA journal_mode = WAL;`, `PRAGMA busy_timeout = 5000;`

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    aws_accounts ||--o{ iam_users : owns
    aws_accounts ||--o{ mock_vpcs : contains
    aws_accounts ||--o{ hosted_zones : owns
    aws_accounts ||--o{ audit_logs : tracks
    iam_users ||--o{ user_sessions : authenticates
    iam_users ||--o{ audit_logs : performs
    mock_vpcs ||--o{ hosted_zones : "associates (private zones)"
    hosted_zones ||--o{ dns_records : contains
    dns_records ||--|{ dns_record_values : "stores 1..N values"
```

---

## 2. Design Rationale & Normalization Choices

1. **Normalized `dns_record_values` Child Table (3NF):**
   In Route 53, a single Resource Record Set (RRSet) — such as `acme-cloud.io [A]` — maps to one or more target values (e.g., `192.0.2.10` and `192.0.2.11`). Storing values in `dns_record_values` (`ON DELETE CASCADE`) rather than packing comma-delimited strings enables clean `LIKE` searching over record values (`EXISTS` subquery), preserves display ordering (`sort_order`), and avoids JSON escaping ambiguity in SQLite queries.
2. **Route 53 RRSet Uniqueness Key:**
   `UNIQUE (hosted_zone_id, name, record_type, routing_identifier)` enforces AWS Route 53's rule that a Hosted Zone cannot contain two separate Simple-routing `A` record sets for the exact same FQDN; multiple IP addresses belong inside the single RRSet's `dns_record_values`.
3. **Split-Horizon DNS Support on Hosted Zones:**
   `UNIQUE (account_id, domain_name, zone_type)` allows a `PUBLIC` and a `PRIVATE` Hosted Zone to share a domain name (common enterprise AWS split-horizon DNS) while preventing accidental duplicate zones of the same type.
4. **System Default Apex `NS` Flag:**
   `dns_records.is_system_default` distinguishes the auto-provisioned apex `NS` record created during Hosted Zone initialization so the UI and backend can display a Route 53 warning before deleting authoritative nameservers.
5. **Dynamic `record_count` Calculation:**
   `record_count` is computed dynamically (`COUNT(dns_records.id)`) rather than persisted as a denormalized counter column, guaranteeing zero drift during create, delete, bulk delete, or cascade delete operations.
6. **Mandatory Foreign Key Enforcement in SQLite:**
   SQLite defaults to `foreign_keys = OFF` per connection. Every SQLAlchemy connection initializes `PRAGMA foreign_keys = ON` on connect so deleting a Hosted Zone atomically cascades to `dns_records` and `dns_record_values`.

---

## 3. Table Specifications

### 3.1 `aws_accounts` (Mocked AWS Account Context)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | 12-digit AWS account ID (e.g., `'123456789012'`) |
| `account_alias` | `TEXT` | `NOT NULL UNIQUE` | Friendly alias (e.g., `'acme-prod-dns'`) |
| `organization_id` | `TEXT` | `NOT NULL` | Mocked AWS Organizations ID (e.g., `'o-9a8b7c6d5e'`) |
| `billing_plan` | `TEXT` | `NOT NULL` | Mocked billing/support tier label |
| `created_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 timestamp |

### 3.2 `iam_users` (Mocked IAM & Root Principals)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUIDv4 identifier |
| `account_id` | `TEXT` | `NOT NULL FK -> aws_accounts(id) ON DELETE CASCADE` | Owning mocked AWS account |
| `username` | `TEXT` | `NOT NULL` | IAM username (e.g., `'dns-admin'`) or `'root'` |
| `email` | `TEXT` | `NOT NULL` | Login email/identifier |
| `display_name` | `TEXT` | `NOT NULL` | Console header display name |
| `principal_type` | `TEXT` | `NOT NULL CHECK IN ('IAM_USER', 'ROOT')` | Matches AWS Sign-In principal modes |
| `arn` | `TEXT` | `NOT NULL UNIQUE` | Mocked ARN (`arn:aws:iam::123456789012:user/dns-admin`) |
| `role_label` | `TEXT` | `NOT NULL` | Mocked IAM permission boundary summary |
| `password_hash` | `TEXT` | `NOT NULL` | PBKDF2-SHA256 / Argon2 salted hash |
| `is_active` | `INTEGER` | `NOT NULL DEFAULT 1 CHECK IN (0, 1)` | Active principal flag |
| `created_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 timestamp |

- **Unique Constraint:** `UNIQUE (account_id, username)`

### 3.3 `user_sessions` (Persistent Auth Sessions)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUIDv4 session ID |
| `token_hash` | `TEXT` | `NOT NULL UNIQUE` | SHA-256 hex digest of opaque session token |
| `user_id` | `TEXT` | `NOT NULL FK -> iam_users(id) ON DELETE CASCADE` | Authenticated IAM principal |
| `expires_at` | `TEXT` | `NOT NULL` | UTC expiration timestamp (default +7 days) |
| `revoked_at` | `TEXT` | `NULL` | Non-null after explicit logout |
| `created_at` | `TEXT` | `NOT NULL` | Session creation UTC timestamp |
| `last_seen_at` | `TEXT` | `NOT NULL` | Updated periodically on session validation |

### 3.4 `mock_vpcs` (Mocked AWS VPCs for Private Zones)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | Mocked VPC ID (e.g., `'vpc-0a1b2c3d4e5f67890'`) |
| `account_id` | `TEXT` | `NOT NULL FK -> aws_accounts(id) ON DELETE CASCADE` | Owning mocked AWS account |
| `region` | `TEXT` | `NOT NULL` | AWS Region code (e.g., `'us-east-1'`) |
| `name` | `TEXT` | `NOT NULL` | VPC tag name (e.g., `'prod-core-vpc'`) |
| `cidr_block` | `TEXT` | `NOT NULL` | VPC IPv4 CIDR (e.g., `'10.20.0.0/16'`) |

### 3.5 `hosted_zones`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | Route 53 format ID (`Z` + 15 uppercase alphanumeric) |
| `account_id` | `TEXT` | `NOT NULL FK -> aws_accounts(id) ON DELETE CASCADE` | Owning mocked AWS account |
| `domain_name` | `TEXT` | `NOT NULL` | Lowercase FQDN without trailing dot (`acme-cloud.io`) |
| `zone_type` | `TEXT` | `NOT NULL CHECK IN ('PUBLIC', 'PRIVATE')` | Public or Private hosted zone |
| `comment` | `TEXT` | `NOT NULL DEFAULT ''` | Optional description (max 256 chars) |
| `vpc_id` | `TEXT` | `NULL FK -> mock_vpcs(id) ON DELETE SET NULL` | Associated VPC when `zone_type = 'PRIVATE'` |
| `vpc_region` | `TEXT` | `NULL` | Region of associated VPC |
| `name_servers_json` | `TEXT` | `NOT NULL` | JSON array of 4 assigned `*.awsdns-*` nameservers |
| `caller_reference` | `TEXT` | `NOT NULL UNIQUE` | Idempotency UUID matching AWS HostedZone metadata |
| `created_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 timestamp |

- **Unique Constraint:** `UNIQUE (account_id, domain_name, zone_type)`

### 3.6 `dns_records`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUIDv4 record ID |
| `hosted_zone_id` | `TEXT` | `NOT NULL FK -> hosted_zones(id) ON DELETE CASCADE` | Parent Hosted Zone |
| `name` | `TEXT` | `NOT NULL` | Normalized lowercase FQDN (`www.acme-cloud.io`) |
| `record_type` | `TEXT` | `NOT NULL CHECK IN ('A','AAAA','CNAME','TXT','MX','NS','PTR','SRV','CAA')` | Supported DNS record type |
| `ttl` | `INTEGER` | `NOT NULL DEFAULT 300 CHECK (ttl >= 0 AND ttl <= 2147483647)` | Time to Live in seconds |
| `routing_policy` | `TEXT` | `NOT NULL DEFAULT 'SIMPLE' CHECK IN ('SIMPLE')` | Routing policy metadata |
| `routing_identifier` | `TEXT` | `NOT NULL DEFAULT ''` | Differentiator for non-simple routing (empty for Simple) |
| `is_system_default` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK IN (0, 1)` | Marks auto-provisioned apex `NS` record |
| `created_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 timestamp |

- **Unique Constraint:** `UNIQUE (hosted_zone_id, name, record_type, routing_identifier)`

### 3.7 `dns_record_values`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUIDv4 value row ID |
| `record_id` | `TEXT` | `NOT NULL FK -> dns_records(id) ON DELETE CASCADE` | Parent RRSet |
| `value` | `TEXT` | `NOT NULL` | Individual record target/data value |
| `sort_order` | `INTEGER` | `NOT NULL DEFAULT 0` | Preserves display & export order |

### 3.8 `audit_logs` (Lightweight Activity History)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | UUIDv4 log entry ID |
| `account_id` | `TEXT` | `NOT NULL FK -> aws_accounts(id) ON DELETE CASCADE` | Account scope |
| `user_id` | `TEXT` | `NULL FK -> iam_users(id) ON DELETE SET NULL` | Acting IAM user |
| `action` | `TEXT` | `NOT NULL` | e.g., `CREATE_HOSTED_ZONE`, `UPDATE_RECORD`, `IMPORT_BIND` |
| `resource_type` | `TEXT` | `NOT NULL` | `HOSTED_ZONE`, `DNS_RECORD`, `AUTH_SESSION` |
| `resource_id` | `TEXT` | `NOT NULL` | Affected resource ID |
| `summary` | `TEXT` | `NOT NULL` | Human-readable summary |
| `created_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 timestamp |

---

## 4. Complete SQLite DDL

```sql
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 5000;

CREATE TABLE aws_accounts (
    id TEXT PRIMARY KEY,
    account_alias TEXT NOT NULL UNIQUE,
    organization_id TEXT NOT NULL,
    billing_plan TEXT NOT NULL DEFAULT 'Enterprise Support (Mocked)',
    created_at TEXT NOT NULL
);

CREATE TABLE iam_users (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES aws_accounts(id) ON DELETE CASCADE,
    username TEXT NOT NULL,
    email TEXT NOT NULL,
    display_name TEXT NOT NULL,
    principal_type TEXT NOT NULL CHECK (principal_type IN ('IAM_USER', 'ROOT')),
    arn TEXT NOT NULL UNIQUE,
    role_label TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL,
    UNIQUE (account_id, username)
);

CREATE TABLE user_sessions (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL REFERENCES iam_users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    revoked_at TEXT NULL,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL
);

CREATE TABLE mock_vpcs (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES aws_accounts(id) ON DELETE CASCADE,
    region TEXT NOT NULL,
    name TEXT NOT NULL,
    cidr_block TEXT NOT NULL
);

CREATE TABLE hosted_zones (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES aws_accounts(id) ON DELETE CASCADE,
    domain_name TEXT NOT NULL,
    zone_type TEXT NOT NULL CHECK (zone_type IN ('PUBLIC', 'PRIVATE')),
    comment TEXT NOT NULL DEFAULT '',
    vpc_id TEXT NULL REFERENCES mock_vpcs(id) ON DELETE SET NULL,
    vpc_region TEXT NULL,
    name_servers_json TEXT NOT NULL,
    caller_reference TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (account_id, domain_name, zone_type)
);

CREATE TABLE dns_records (
    id TEXT PRIMARY KEY,
    hosted_zone_id TEXT NOT NULL REFERENCES hosted_zones(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    record_type TEXT NOT NULL CHECK (
        record_type IN ('A', 'AAAA', 'CNAME', 'TXT', 'MX', 'NS', 'PTR', 'SRV', 'CAA')
    ),
    ttl INTEGER NOT NULL DEFAULT 300 CHECK (ttl >= 0 AND ttl <= 2147483647),
    routing_policy TEXT NOT NULL DEFAULT 'SIMPLE' CHECK (routing_policy IN ('SIMPLE')),
    routing_identifier TEXT NOT NULL DEFAULT '',
    is_system_default INTEGER NOT NULL DEFAULT 0 CHECK (is_system_default IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (hosted_zone_id, name, record_type, routing_identifier)
);

CREATE TABLE dns_record_values (
    id TEXT PRIMARY KEY,
    record_id TEXT NOT NULL REFERENCES dns_records(id) ON DELETE CASCADE,
    value TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE audit_logs (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES aws_accounts(id) ON DELETE CASCADE,
    user_id TEXT NULL REFERENCES iam_users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT NOT NULL,
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL
);

-- Indexes for search, filtering, and foreign key joins
CREATE INDEX idx_iam_users_account_id ON iam_users(account_id);
CREATE INDEX idx_iam_users_email ON iam_users(email);
CREATE INDEX idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX idx_user_sessions_expires_at ON user_sessions(expires_at);
CREATE INDEX idx_hosted_zones_account_domain ON hosted_zones(account_id, domain_name);
CREATE INDEX idx_hosted_zones_account_type ON hosted_zones(account_id, zone_type);
CREATE INDEX idx_dns_records_zone_type_name ON dns_records(hosted_zone_id, record_type, name);
CREATE INDEX idx_dns_records_zone_created ON dns_records(hosted_zone_id, created_at);
CREATE INDEX idx_dns_record_values_record_order ON dns_record_values(record_id, sort_order);
CREATE INDEX idx_dns_record_values_value ON dns_record_values(value);
CREATE INDEX idx_audit_logs_account_created ON audit_logs(account_id, created_at DESC);

-- Added in Alembic 0002_health_checks_and_traffic_policies:
-- health_checks (id, account_id, name, protocol, target, port, resource_path, request_interval, failure_threshold, status, created_at, updated_at)
-- traffic_policies (id, account_id, name, routing_strategy, version, document_json, comment, created_at, updated_at)
```

---

## 5. Indexing, Migration & Seed Strategy

### 5.1 Query Performance Notes
- **Hosted Zones Pagination + Search:** Filtered by `account_id`, optional `zone_type`, and case-insensitive `LIKE` across `domain_name`, `id`, and `comment`, using an aggregated `LEFT JOIN` (or correlated `COUNT`) on `dns_records` grouped by `hosted_zone_id`.
- **DNS Records Pagination + Value Search:** Filtered by `hosted_zone_id`, optional `record_type`, and case-insensitive `LIKE` across `dns_records.name`, `dns_records.record_type`, or `EXISTS (SELECT 1 FROM dns_record_values v WHERE v.record_id = dns_records.id AND v.value LIKE ?)`, avoiding row multiplication bugs during `LIMIT`/`OFFSET` pagination!

### 5.2 Initial Seed Data Plan
An idempotent seed module (`app/db/seed.py`, also runnable via `scripts/seed.py`) populates on empty database initialization:
- **1 Mocked AWS Account:** `123456789012` (`acme-prod-dns`, Org `o-9a8b7c6d5e`).
- **2 Demo Principals:**
  - IAM User: `dns-admin` / `admin@acme-cloud.io` (`AdministratorAccess`)
  - Root User: `root@acme-cloud.io` (`AWS Account Root User`)
- **2 Mocked VPCs:** `vpc-0a1b2c3d4e5f67890` (`us-east-1`, `prod-core-vpc`) and `vpc-0f9e8d7c6b5a43210` (`us-west-2`, `staging-eks-vpc`).
- **4 Realistic Hosted Zones & 25+ Seeded Records:**
  1. `acme-cloud.io` (`PUBLIC`, 15+ records demonstrating all applicable types: `NS`, `A`, `AAAA`, `CNAME`, `MX`, `TXT` SPF/DMARC/DKIM, `SRV`, `CAA`).
  2. `internal.acme-cloud.local` (`PRIVATE`, associated with `vpc-0a1b2c3d4e5f67890`, internal `A`, `CNAME`, `SRV`, `TXT` records).
  3. `2.0.192.in-addr.arpa` (`PUBLIC`, reverse DNS zone populated with `NS` and `PTR` records).
  4. `dev-sandbox.net` (`PUBLIC`, lightweight staging zone for quick delete/edit testing).
