# Requirements Traceability & Gap Analysis

> **Project:** AWS Route 53 Clone (Scaler SDE Fullstack Assignment)  
> **Phase:** Pre-Implementation Architecture & Planning  
> **Authoritative Sources:** Attached `Assignment: AWS Route53 Clone` (4-page PDF) and Project Specification Prompt

---

## 1. Executive Summary & Scope Boundaries

This project delivers a functional web clone of the **AWS Route 53 Management Console** backed by a persistent **SQLite** database and a **Python FastAPI** REST API, paired with a **Next.js (TypeScript)** frontend.

- **In Scope:** Authentic AWS Route 53 Console UI/UX, mocked AWS authentication and IAM/Account context with persistent sessions, full CRUD with search/filter/sort/pagination for Hosted Zones and DNS Records (9 record types), realistic DNS record syntax and conflict validation, placeholder "Coming Soon" views for secondary Route 53 sections, and optional bonus capabilities (BIND import/export, JSON export, dark mode, keyboard shortcuts, bulk actions).
- **Explicitly Out of Scope:** Real authoritative DNS resolution (`bind9`/`PowerDNS`), actual AWS SDK (`boto3`) calls, live Route 53 nameserver delegation, real VPC/EC2 integration, real domain registration, and billing processing.

---

## 2. Requirements Analysis by Domain

### 2.1 Technology Stack & Deliverables
| Constraint | Specification | Notes |
|---|---|---|
| Frontend | Next.js (TypeScript) | App Router (`frontend/src/app/`), strict TypeScript (`strict: true`). |
| Backend | Python FastAPI | Layered service architecture (`backend/app/`), Pydantic v2 schemas, Alembic migrations. |
| Database | SQLite | Persistent file-backed SQLite (`PRAGMA foreign_keys=ON`, `PRAGMA journal_mode=WAL`). |
| Deliverables | `frontend/`, `backend/`, `README.md`, hosted demo URL | `README.md` must cover Setup instructions, Architecture overview, Database schema, and API overview. |

### 2.2 Authentication & Mocked AWS Context
1. **Mock Login & Logout:** Users must be able to sign in via an AWS-authentic Sign-In screen (supporting IAM User / Root User style flow with demo credentials helper) and sign out explicitly.
2. **Persistent Sessions:** Reloading the browser, opening new tabs, or restarting the backend process must preserve authenticated sessions until logout or expiration.
3. **Mocked AWS Dependencies:** AWS Account ID (e.g., `1234-5678-9012`), Account Alias, IAM Principal/ARN, Organizations status, Billing tier, and Mocked VPCs (for Private Hosted Zones) must be simulated without real AWS credentials.

### 2.3 Hosted Zones Management
1. **View Hosted Zones:** Tabular inventory displaying Domain Name, Type (`Public` / `Private`), Record Count, Hosted Zone ID (`Z...`), Description/Comment, and Created timestamp. Clicking a zone navigates to `/hosted-zones/[zoneId]`.
2. **Search & Filter Hosted Zones:** Search by domain name, Hosted Zone ID, or comment; filter by zone type (`All`, `Public`, `Private`); sort columns; paginate large lists.
3. **Create Hosted Zone:** Form/modal matching Route 53 creation workflow: Domain Name validation (FQDN), Zone Type (`Public hosted zone` vs `Private hosted zone`), optional Comment (max 256 chars), and optional VPC association when `Private` is selected. Automatically provisions 4 Route 53-format nameservers (`ns-*.awsdns-*.com/net/org/co.uk`) and an initial apex `NS` record set.
4. **Edit Hosted Zone:** Update mutable Hosted Zone metadata (Description/Comment and Private VPC association). Domain name and Zone ID remain immutable after creation, matching AWS Route 53 behavior.
5. **Delete Hosted Zone:** Destructive confirmation modal displaying zone domain, ID, and record count, requiring explicit confirmation (typing `"delete"`) before atomically deleting the zone and cascading all child DNS records in SQLite.

### 2.4 DNS Records Management
1. **Supported Record Types (9 Mandatory):**
   - `A` — One or more IPv4 addresses.
   - `AAAA` — One or more IPv6 addresses.
   - `CNAME` — Canonical target hostname (single value; forbidden at zone apex alongside apex NS records).
   - `TXT` — Quoted or plain text records (SPF/DKIM/DMARC/verification strings, including underscore labels like `_dmarc`).
   - `MX` — `<priority> <mail-server-hostname>` pairs.
   - `NS` — Authoritative nameserver hostnames (apex default or subdomain delegation).
   - `PTR` — Pointer target hostname (typically in `in-addr.arpa` / `ip6.arpa` zones).
   - `SRV` — `<priority> <weight> <port> <target-hostname>` tuples (supporting `_service._proto` labels).
   - `CAA` — `<flags> <tag> "<value>"` entries (`issue`, `issuewild`, `iodef`).
2. **Full Record CRUD:**
   - **View Records:** Inside `/hosted-zones/[zoneId]`, display Hosted Zone summary card (Name servers, Zone ID, Type, Record count, Comment) plus Records table showing Record Name, Type, Routing Policy, Value/Traffic routed to, and TTL.
   - **Search & Filter Records:** Search by record name, type, or value; filter by record type dropdown/chips; paginate (`10 / 25 / 50 / 100` per page).
   - **Create Record:** Route 53-inspired record editor with subdomain prefix input + static `.zone-domain` suffix preview, record type selector with descriptive labels, dynamic type-specific value placeholder/helper, TTL input with unit/presets (`60s`, `300s`, `3600s`, `86400s`), and routing policy selector (`Simple routing`).
   - **Edit Record:** Modify record TTL, values, or name (while preserving RRSet uniqueness constraints).
   - **Delete Record:** Confirmation modal displaying exact record details; warns if deleting a system-provisioned apex `NS` record.

### 2.5 Route 53 UX & Visual Fidelity
- Must match the AWS Management Console / Route 53 visual grammar (AWS unified top bar, global region badge, collapsible Route 53 left navigation sidebar, breadcrumbs, dense data tables, filter chips, pagination controls, slide-over/modal forms, and top flashbar notifications).
- Must NOT look like a generic SaaS template or gradient-heavy AI admin UI.

### 2.6 Placeholder ("Coming Soon") Sections
Navigation and routes must exist for:
- `/dashboard` — Dashboard
- `/traffic-policies` — Traffic Policies
- `/health-checks` — Health Checks
- `/resolver` — Resolver
- `/profiles` — Profiles

### 2.7 Optional Bonus Capabilities
- **Import DNS records from BIND zone files** (`$ORIGIN`, `$TTL`, standard RR lines for the 9 types).
- **Export Hosted Zones** as structured JSON or standard BIND zone file.
- **Dark Mode** matching AWS Console dark palette, persisted across sessions.
- **Keyboard Shortcuts** (`/` or `Alt+S` search focus, `Esc` modal close, `?` shortcut help overlay).
- **Bulk Operations** (multi-row selection for bulk deleting DNS records or hosted zones).

---

## 3. Requirements Traceability Matrix (RTM)

| Req ID | Requirement | Source | Backend Endpoint(s) | DB Table(s) | Frontend Route / Component | Stage & Verification |
|---|---|---|---|---|---|---|
| `REQ-AUTH-01` | Mock Login (IAM / Root style) | PDF p.1 / Prompt §1 | `POST /api/v1/auth/login` | `iam_users`, `user_sessions` | `/login`, `features/auth/LoginForm` | Stage 2 & 4: `pytest` + browser login test |
| `REQ-AUTH-02` | Logout (server revocation + cookie clear) | PDF p.1 / Prompt §1 | `POST /api/v1/auth/logout` | `user_sessions` | `components/layout/AwsTopNav` | Stage 2 & 4: `pytest` + post-logout guard check |
| `REQ-AUTH-03` | Session persistence across reloads | PDF p.1 / Prompt §1 | `GET /api/v1/auth/me` | `user_sessions`, `iam_users`, `aws_accounts` | `features/auth/AuthProvider`, `middleware.ts` | Stage 2 & 4: Refresh page retains session |
| `REQ-AUTH-04` | Mock AWS Account, IAM, Org, VPC context | PDF p.1 / Prompt §1 | `GET /api/v1/auth/mock-context` | `aws_accounts`, `iam_users`, `mock_vpcs` | `AwsTopNav`, `CreateHostedZoneModal` | Stage 2 & 4: Account menu & VPC selector render |
| `REQ-HZ-01` | View Hosted Zones list + details | PDF p.1 / Prompt §2 | `GET /api/v1/hosted-zones`, `GET /api/v1/hosted-zones/{zone_id}` | `hosted_zones`, `dns_records` | `/hosted-zones`, `/hosted-zones/[zoneId]` | Stage 3 & 5: Table & details card accuracy |
| `REQ-HZ-02` | Search, filter, sort, paginate Hosted Zones | PDF p.2 / Prompt §2,4 | `GET /api/v1/hosted-zones?search=&zone_type=&page=&page_size=` | `hosted_zones` | `components/hosted-zones/HostedZonesTable` | Stage 3 & 5: Query params & pagination test |
| `REQ-HZ-03` | Create Hosted Zone + auto NS provisioning | PDF p.2 / Prompt §2 | `POST /api/v1/hosted-zones` | `hosted_zones`, `dns_records`, `dns_record_values` | `components/hosted-zones/CreateHostedZoneModal` | Stage 3 & 5: Persisted after restart |
| `REQ-HZ-04` | Edit Hosted Zone (comment, VPC assoc.) | PDF p.2 / Prompt §2 | `PATCH /api/v1/hosted-zones/{zone_id}` | `hosted_zones` | `components/hosted-zones/EditHostedZoneModal` | Stage 3 & 5: Edit persists in SQLite |
| `REQ-HZ-05` | Delete Hosted Zone + cascade records | PDF p.2 / Prompt §2 | `DELETE /api/v1/hosted-zones/{zone_id}` | `hosted_zones`, `dns_records`, `dns_record_values` | `components/hosted-zones/DeleteHostedZoneModal` | Stage 3 & 5: Cascade delete verified in DB |
| `REQ-REC-01` | Support 9 DNS types (`A..CAA`) w/ validation | PDF p.2 / Prompt §3 | `POST/PATCH .../records` | `dns_records`, `dns_record_values` | `components/dns-records/RecordFormDrawer` | Stage 3 & 5: Positive/negative tests per type |
| `REQ-REC-02` | View DNS Records in Hosted Zone | PDF p.2 / Prompt §3 | `GET /api/v1/hosted-zones/{zone_id}/records` | `dns_records`, `dns_record_values` | `/hosted-zones/[zoneId]`, `RecordsTable` | Stage 3 & 5: Multi-value rows & TTL display |
| `REQ-REC-03` | Search, filter by type, paginate Records | PDF p.2 / Prompt §3,4 | `GET .../records?search=&record_type=&page=&page_size=` | `dns_records`, `dns_record_values` | `RecordsTable` toolbar & filter chips | Stage 3 & 5: Filter + search + page verification |
| `REQ-REC-04` | Create DNS Record w/ apex & RRSet checks | PDF p.2 / Prompt §3 | `POST /api/v1/hosted-zones/{zone_id}/records` | `dns_records`, `dns_record_values` | `RecordFormDrawer` (Create mode) | Stage 3 & 5: Conflict `409` & validation `422` |
| `REQ-REC-05` | Edit DNS Record | PDF p.2 / Prompt §3 | `PATCH /api/v1/hosted-zones/{zone_id}/records/{record_id}` | `dns_records`, `dns_record_values` | `RecordFormDrawer` (Edit mode) | Stage 3 & 5: Updates values/TTL cleanly |
| `REQ-REC-06` | Delete DNS Record | PDF p.2 / Prompt §3 | `DELETE /api/v1/hosted-zones/{zone_id}/records/{record_id}` | `dns_records`, `dns_record_values` | `DeleteRecordModal` | Stage 3 & 5: Record removed + count decrements |
| `REQ-UX-01` | AWS Console Shell (Header, Sidebar, Breadcrumbs) | PDF p.1,2 / Prompt §4 | N/A | N/A | `components/layout/ConsoleShell`, `AwsTopNav`, `Route53Sidebar` | Stage 4: Visual & responsive layout audit |
| `REQ-UX-02` | Flashbar Notifications & Modals | PDF p.3 / Prompt §4 | N/A | N/A | `components/ui/Flashbar`, `components/ui/Modal` | Stage 4 & 5: Success/error banners on CRUD |
| `REQ-MOCK-01` | Coming Soon: Dashboard | PDF p.3 / Prompt §5 | N/A | N/A | `/dashboard` | Stage 4: Sidebar link + Coming Soon UI |
| `REQ-MOCK-02` | Coming Soon: Traffic Policies | PDF p.3 / Prompt §5 | N/A | N/A | `/traffic-policies` | Stage 4: Sidebar link + Coming Soon UI |
| `REQ-MOCK-03` | Coming Soon: Health Checks | PDF p.3 / Prompt §5 | N/A | N/A | `/health-checks` | Stage 4: Sidebar link + Coming Soon UI |
| `REQ-MOCK-04` | Coming Soon: Resolver | PDF p.3 / Prompt §5 | N/A | N/A | `/resolver` | Stage 4: Sidebar link + Coming Soon UI |
| `REQ-MOCK-05` | Coming Soon: Profiles | PDF p.3 / Prompt §5 | N/A | N/A | `/profiles` | Stage 4: Sidebar link + Coming Soon UI |
| `REQ-BONUS-01` | Import BIND zone file | PDF p.3 (Optional) | `POST /api/v1/hosted-zones/{zone_id}/import-bind` | `dns_records`, `dns_record_values` | `ImportBindModal` | Stage 6: BIND parser unit & UI test |
| `REQ-BONUS-02` | Export Hosted Zone (JSON / BIND) | PDF p.3 (Optional) | `GET /api/v1/hosted-zones/{zone_id}/export?format=` | `hosted_zones`, `dns_records`, `dns_record_values` | `ExportZoneDropdown` | Stage 6: Download JSON & `.zone` verified |
| `REQ-BONUS-03` | Dark Mode | PDF p.3 (Optional) | Optional user preference | `localStorage` | `ThemeProvider`, `AwsTopNav` | Stage 6: Contrast check in Light & Dark |
| `REQ-BONUS-04` | Keyboard Shortcuts | PDF p.3 (Optional) | N/A | N/A | `hooks/useKeyboardShortcuts`, `ShortcutsModal` | Stage 6: `/`, `Alt+S`, `Esc`, `?` verified |
| `REQ-BONUS-05` | Bulk Operations (Bulk Delete) | PDF p.3 (Optional) | `POST .../bulk-delete` | `hosted_zones`, `dns_records` | Multi-select checkboxes + Bulk delete modal | Stage 6: Atomic batch delete verified |
| `REQ-DELIV-01` | Clean repo, `README.md`, hosted demo link | PDF p.3,4 | `/api/v1/health` | All | All | Stage 7: Docs, Docker, live deployment check |

---

## 4. Assumptions & Missing Reference Materials

### 4.1 Missing Files & Materials Identified
1. **`docs/assignment.pdf` on disk:** The workspace at `c:\Users\Asus\Downloads\Scalar` was initially empty and did not contain `docs/assignment.pdf`. However, the complete 4-page assignment PDF (`Assignment: AWS Route53 Clone`) was attached directly to the planning request and fully inspected.
2. **Visual Reference Assets (`docs/reference/`):** No screenshots, Figma frames, HAR captures, or sample BIND zone exports of the AWS Route 53 Console exist in `docs/reference/`. Design tokens, navigation labels, and workflows are therefore specified from the standard AWS Management Console / Cloudscape Visual Refresh design language. Adding reference screenshots to `docs/reference/` before Stage 5 UI polish is recommended for pixel-level QA.
3. **Uninstalled Agent Skills (`.agents/`):** The 6 skill installation commands referenced at the start of the project brief (`frontend-design`, `frontend-design-deslop`, `vercel-react-best-practices`, `web-design-guidelines`, `fastapi`, `webapp-testing`) are not yet installed in the workspace `.agents/` directory or global skill directory. These should be installed during Stage 0 before application coding begins.
4. **Target Repository Root Mapping:** The directory diagram uses `route53-clone/` as the conceptual repository root, whereas the active workspace is `c:\Users\Asus\Downloads\Scalar`. Unless instructed to nest inside a `route53-clone/` subdirectory, `frontend/`, `backend/`, `docs/`, `scripts/`, `README.md`, and `.env.example` should reside directly at the workspace root (`c:\Users\Asus\Downloads\Scalar`).

### 4.2 Architectural & Product Assumptions
1. **Default Authenticated Landing Route:** Although `/dashboard` is a mocked "Coming Soon" placeholder per the assignment, redirecting `/` (when authenticated) directly to `/hosted-zones` ensures evaluators immediately see the primary functional Route 53 workspace rather than a placeholder page. `/dashboard` remains directly accessible in the left navigation.
2. **Hosted Zone Edit Mutability:** Matching real AWS Route 53, a Hosted Zone's `domain_name`, `aws_zone_id`, and `zone_type` are immutable after creation; editing a Hosted Zone updates its `comment` (description) and (for Private zones) `vpc_id` / `vpc_region`.
3. **Apex `NS` Provisioning & Protection:** Creating a Hosted Zone automatically assigns 4 simulated AWS authoritative nameservers and inserts an initial apex `NS` record marked `is_system_default = true`. Users may edit/add records, while deleting the system apex `NS` record triggers an explicit Route 53 warning (or is prevented unless forced) to mirror real console behavior.
4. **Routing Policy Scope:** The `routing_policy` field defaults to `SIMPLE` (Simple routing). Other AWS policies (Weighted, Latency, Failover, Geolocation) are intentionally excluded from DNS evaluation because no real DNS resolution engine is built; UI options can optionally display a clear "Simple routing (active)" experience without misleading controls.
5. **Same-Origin API Proxy for Hosted Demo:** Because Next.js (e.g., Vercel) and FastAPI (e.g., Render/Railway/Fly) are commonly hosted on different origins in a live demo, Next.js will proxy `/api/v1/*` requests to FastAPI (`BACKEND_INTERNAL_URL`) so `HttpOnly` session cookies remain first-party same-origin and avoid third-party cookie rejection.
6. **Single-Tenant Sandbox with Multi-User Seed:** All seeded Hosted Zones belong to a single mocked AWS Account (`123456789012`, alias `acme-prod-dns`), allowing any mocked IAM credential in that account (`admin` or `developer`) to inspect and manage the account's Hosted Zones persistently.
