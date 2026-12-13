# System Architecture & Design System Specification

> **Project:** AWS Route 53 Clone  
> **Stack:** Next.js (App Router, TypeScript) · Python FastAPI · SQLite (SQLAlchemy + Alembic)

---

## 1. High-Level System Architecture

The application follows a decoupled client-server architecture with a thin **same-origin BFF/rewrite boundary** inside Next.js so browser cookies remain first-party across both local development (`localhost:3000` -> `localhost:8000`) and split cloud deployments (e.g., Vercel + Render/Railway).

```mermaid
flowchart LR
    Browser["Browser (Next.js App Client)"]
    NextProxy["Next.js Rewrite / Proxy (/api/v1/*)"]
    FastAPI["FastAPI Application (/api/v1)"]
    AuthSvc["Auth & Session Service"]
    ZoneSvc["Hosted Zone Service"]
    DnsSvc["DNS Record & Validator Service"]
    BindSvc["BIND Import/Export Service"]
    SQLite["SQLite DB (WAL + Foreign Keys ON)"]

    Browser -->|"Page Nav & RSC"| NextProxy
    Browser -->|"Same-Origin JSON + HttpOnly Cookie"| NextProxy
    NextProxy -->|"HTTP Forward + Headers/Cookies"| FastAPI
    FastAPI --> AuthSvc
    FastAPI --> ZoneSvc
    FastAPI --> DnsSvc
    FastAPI --> BindSvc
    AuthSvc --> SQLite
    ZoneSvc --> SQLite
    DnsSvc --> SQLite
    BindSvc --> SQLite
```

### Architectural Principles
1. **Strict Separation of Concerns:** Next.js handles routing, UI rendering, URL state, and form UX; FastAPI handles authentication, business rules, DNS validation, persistence, and pagination; SQLite serves as the single source of truth.
2. **URL-Driven Table State:** Search queries, record type filters, sort order, and pagination (`page`, `page_size`) live in URL query parameters (`useSearchParams`) so browser back/forward and page reloads preserve the exact view.
3. **Zero Silent Failures:** Every backend validation error maps to structured AWS-style error codes (`400`, `401`, `404`, `409`, `422`), surfaced in inline field errors or the Route 53 top **Flashbar**.
4. **Domain Fidelity Over Generic CRUD:** Zone creation auto-provisions 4 simulated AWS nameservers and an apex `NS` record; CNAME apex conflicts and duplicate RRSet keys are rejected identically to Route 53.

---

## 2. Frontend Architecture (`frontend/`)

### 2.1 Directory Structure & Module Boundaries

```text
frontend/src/
├── app/
│   ├── layout.tsx                   # Root HTML, fonts, ThemeProvider, QueryProvider
│   ├── page.tsx                     # Root redirect -> /hosted-zones (or /login)
│   ├── login/
│   │   └── page.tsx                 # AWS Management Console Sign-In screen
│   └── (console)/                   # Route group sharing the AWS Console Shell
│       ├── layout.tsx               # Auth guard + AwsTopNav + Route53Sidebar + Flashbar
│       ├── dashboard/page.tsx       # Route 53 Dashboard (summary, domain check, audit notifications)
│       ├── hosted-zones/
│       │   ├── page.tsx             # Hosted Zones inventory table (radio select, Create/Edit/Delete)
│       │   └── [zoneId]/
│       │       ├── page.tsx         # Zone details card + DNS Records CRUD table
│       │       └── create-record/   # Dedicated Quick Create Record multi-record page
│       ├── traffic-policies/page.tsx # SQLite-backed Traffic Policies manager
│       ├── health-checks/page.tsx   # SQLite-backed simulated Health Checks manager
│       ├── resolver/page.tsx        # Seeded VPCs table + Coming Soon endpoints
│       └── profiles/page.tsx        # Coming Soon: Route 53 Profiles
├── components/
│   ├── ui/                          # AWS Cloudscape-styled Radix/Tailwind primitives
│   │   ├── Button.tsx               # Primary (#0972d3), Normal, Link, Danger variants
│   │   ├── Input.tsx                # Compact 32px AWS form inputs + inline error state
│   │   ├── Select.tsx               # Accessible Radix Select styled to Cloudscape specs
│   │   ├── Badge.tsx                # Status badges (Public, Private, Record Type pills)
│   │   ├── Container.tsx            # White bordered card with header/actions/body slots
│   │   ├── KeyValueGrid.tsx         # 3-column summary metadata grid w/ copy buttons
│   │   ├── DataTable.tsx            # Selectable, sortable dense AWS table + toolbar
│   │   ├── FilterBar.tsx            # Search input + property filter select + active tokens
│   │   ├── Pagination.tsx           # Route 53 "< 1 2 3 >" + page size preferences
│   │   ├── Modal.tsx                # Confirmation & form dialog (Esc/backdrop accessible)
│   │   ├── Drawer.tsx               # Slide-over right panel for Create/Edit Record
│   │   ├── Flashbar.tsx             # Persistent dismissible AWS top notification stack
│   │   └── CopyButton.tsx           # One-click clipboard copy with inline "Copied" state
│   ├── layout/
│   │   ├── AwsTopNav.tsx            # Dark #0f141a header (Services, Search, Global pill, Account)
│   │   ├── Route53Sidebar.tsx       # 240px collapsible Route 53 navigation tree
│   │   ├── Breadcrumbs.tsx          # Route 53 > Hosted zones > example.com
│   │   └── ComingSoonPanel.tsx      # Standardized AWS Coming Soon placeholder container
│   ├── hosted-zones/
│   │   ├── HostedZonesTable.tsx     # Main zone inventory view
│   │   ├── CreateHostedZoneModal.tsx # Public/Private radio cards, VPC picker, comment
│   │   ├── EditHostedZoneModal.tsx  # Edit description & private VPC association
│   │   └── DeleteHostedZoneModal.tsx # Requires typing "delete", shows record count warning
│   └── dns-records/
│       ├── ZoneSummaryCard.tsx      # Expandable Hosted Zone details + 4 NS copy grid
│       ├── RecordsTable.tsx         # Searchable, filterable, multi-select DNS records grid
│       ├── QuickCreateRecordView.tsx # Dedicated multi-record Quick Create Record page
│       ├── RecordFormDrawer.tsx     # Edit DNS record with live FQDN & type rules
│       ├── DeleteRecordModal.tsx    # Single/Bulk record delete w/ apex NS warning
│       ├── ImportBindModal.tsx      # Bonus: BIND zone file upload/paste preview
│       └── ExportZoneMenu.tsx       # Bonus: Download JSON or BIND .zone file
├── features/
│   ├── auth/
│   │   ├── AuthProvider.tsx         # Current IAM/Account session state + login/logout actions
│   │   └── LoginForm.tsx            # IAM User / Root User toggle + demo quick-fill
│   ├── hosted-zones/
│   │   ├── queries.ts               # TanStack Query keys, hooks (useHostedZones, mutations)
│   │   └── validation.ts            # Zod schemas for Hosted Zone create/edit
│   └── dns-records/
│       ├── queries.ts               # TanStack Query hooks (useDnsRecords, mutations)
│       ├── recordTypes.ts           # Metadata, placeholders, format hints for all 9 types
│       └── validation.ts            # Client-side pre-submit Zod validation per record type
├── hooks/
│   ├── useUrlTableState.ts          # Syncs search, filters, sort, page, pageSize with URL
│   ├── useFlashbar.ts               # Global notification dispatcher (success/error/info)
│   ├── useTheme.ts                  # Light/Dark mode persisted preference
│   └── useKeyboardShortcuts.ts      # /, Alt+S search focus, ? shortcuts modal, Esc
├── lib/
│   ├── apiClient.ts                 # Typed fetch wrapper, error parser, 401 redirect handler
│   ├── formatters.ts                # Date/TTL formatting, ARN/Zone ID truncation
│   └── cn.ts                        # Tailwind class merge helper
└── types/
    ├── auth.ts
    ├── hostedZone.ts
    ├── dnsRecord.ts
    └── api.ts
```

> **Note on `(console)` Route Group:** Putting `dashboard/`, `hosted-zones/`, `traffic-policies/`, `health-checks/`, `resolver/`, and `profiles/` inside a Next.js App Router route group `(console)/` keeps the exact public URLs (`/dashboard`, `/hosted-zones`, etc.) while sharing one persistent AWS Console shell layout (`AwsTopNav` + `Route53Sidebar`) and keeping `/login` completely isolated from the console chrome.

### 2.2 Frontend State, Caching & Auth Flow
1. **Server State (`@tanstack/react-query`):**
   - Caches paginated queries keyed by `['hosted-zones', params]` and `['dns-records', zoneId, params]`.
   - Mutations (`create`, `update`, `delete`, `bulkDelete`, `importBind`) invalidate affected query keys immediately, trigger AWS-style `Flashbar` notifications, and close active modals/drawers cleanly.
2. **Authentication & Session Persistence:**
   - `next.config.ts` configures `rewrites()` forwarding `/api/v1/:path*` to `${BACKEND_INTERNAL_URL}/api/v1/:path*` so all browser requests are same-origin.
   - Login calls `POST /api/v1/auth/login`, causing FastAPI to set an `HttpOnly`, `SameSite=Lax`, `Path=/` cookie (`r53_session`) backed by `user_sessions` in SQLite.
   - `src/middleware.ts` checks for presence of `r53_session` cookie on protected routes (`/hosted-zones`, `/dashboard`, etc.) and redirects missing cookies to `/login?next=...` with zero UI flash.
   - On mount, `AuthProvider` calls `GET /api/v1/auth/me` to hydrate full IAM user and mocked AWS Account metadata; if `401` is returned (expired/revoked session), it clears state and redirects to `/login`.

---

## 3. Frontend Routes Specification

| Route | Auth Required | Shell | Primary Purpose & Interactive Elements |
|---|---|---|---|
| `/` | Dynamic | None | Server redirect: `/hosted-zones` if `r53_session` cookie exists, otherwise `/login`. |
| `/login` | Public (redirects away if logged in) | AWS Sign-In Page | Mock IAM User / Root User login form, Account ID/alias field, demo credential quick-fill card, error alert banner. |
| `/dashboard` | Protected | Console Shell | Mocked Route 53 Dashboard ("Coming Soon") with service summary cards and quick link to Hosted Zones. |
| `/hosted-zones` | Protected | Console Shell | Hosted Zones table, search input, type filter (`All`/`Public`/`Private`), column sort, pagination, Create/Edit/Delete Zone modals. |
| `/hosted-zones/[zoneId]` | Protected | Console Shell | Breadcrumbs, expandable Hosted Zone Summary Card (ID, Type, 4 NS with copy buttons, Comment), Records table with search, record type filter chips, pagination, Create/Edit Record slide-over drawer, Delete modal, Bonus BIND Import/Export. |
| `/traffic-policies` | Protected | Console Shell | Placeholder "Coming Soon" page matching AWS empty/preview state. |
| `/health-checks` | Protected | Console Shell | Placeholder "Coming Soon" page. |
| `/resolver` | Protected | Console Shell | Placeholder "Coming Soon" page. |
| `/profiles` | Protected | Console Shell | Placeholder "Coming Soon" page. |

---

## 4. Backend Architecture (`backend/`)

### 4.1 Directory Structure

```text
backend/
├── app/
│   ├── main.py                      # FastAPI app factory, CORS, lifespan, exception handlers
│   ├── core/
│   │   ├── config.py                # Pydantic BaseSettings (DATABASE_URL, SESSION_TTL_HOURS, CORS)
│   │   ├── security.py              # PBKDF2/Argon2 password hashing, opaque token generation, SHA-256 token hashing
│   │   └── exceptions.py            # Domain exceptions -> structured JSON error responses
│   ├── db/
│   │   ├── base.py                  # SQLAlchemy DeclarativeBase
│   │   ├── session.py               # Engine w/ SQLite PRAGMAs (WAL, foreign_keys=ON), get_db dependency
│   │   └── seed.py                  # Idempotent startup/CLI seed (mock AWS account, users, VPCs, 4 zones, 25+ records)
│   ├── models/
│   │   ├── aws_account.py           # Mocked AWS Account & MockVPC ORM models
│   │   ├── auth.py                  # IAMUser & UserSession ORM models
│   │   ├── hosted_zone.py           # HostedZone ORM model
│   │   ├── dns_record.py            # DnsRecord & DnsRecordValue ORM models
│   │   └── audit_log.py             # Lightweight AuditLog ORM model
│   ├── schemas/
│   │   ├── common.py                # PaginatedResponse[T], ErrorResponse, MessageResponse
│   │   ├── auth.py                  # LoginRequest, UserOut, AwsAccountOut, MockContextOut
│   │   ├── hosted_zone.py           # HostedZoneCreate, HostedZoneUpdate, HostedZoneOut, BulkDeleteIn
│   │   └── dns_record.py            # DnsRecordCreate, DnsRecordUpdate, DnsRecordOut, RecordTypeEnum
│   ├── services/
│   │   ├── auth_service.py          # Login verification, session issue/validate/revoke
│   │   ├── hosted_zone_service.py   # Zone CRUD, pagination, NS generation, apex NS provisioning
│   │   ├── dns_validator.py         # Strict per-type DNS syntax & RRSet validation (all 9 types)
│   │   ├── dns_record_service.py    # Record CRUD, FQDN normalization, apex CNAME & duplicate RRSet checks
│   │   └── bind_service.py          # Bonus: BIND zone file parser & JSON/BIND serializer
│   └── api/
│       └── v1/
│           ├── router.py            # Combines all v1 endpoint routers
│           ├── deps.py              # get_db, get_current_user, require_zone_access
│           └── endpoints/
│               ├── health.py        # GET /health
│               ├── auth.py          # /auth/login, /auth/logout, /auth/me, /auth/mock-context
│               ├── hosted_zones.py  # /hosted-zones CRUD + bulk-delete + import/export
│               └── dns_records.py   # /hosted-zones/{zone_id}/records CRUD + bulk-delete
├── alembic/
│   ├── env.py
│   └── versions/
│       └── 0001_initial_schema.py
├── tests/
│   ├── conftest.py                  # Isolated temporary SQLite DB fixture + TestClient
│   ├── test_auth.py
│   ├── test_hosted_zones.py
│   ├── test_dns_records.py          # Covers all 9 record types, apex CNAME, duplicates, cascade delete
│   └── test_bind_import_export.py
└── pyproject.toml
```

### 4.2 Layered Backend Rules & SQLite Hardening
1. **Routers stay thin:** Endpoint functions only parse dependencies/params, call a service method, and return Pydantic response models. No SQL queries live inside `api/v1/endpoints/`.
2. **SQLite Engine Configuration (`db/session.py`):**
   Every SQLite connection attaches an event listener executing:
   - `PRAGMA foreign_keys = ON;` (mandatory so `ON DELETE CASCADE` deletes records when a Hosted Zone is deleted — SQLite disables FKs by default!)
   - `PRAGMA journal_mode = WAL;` (prevents reader/writer lock contention during concurrent UI fetches)
   - `PRAGMA busy_timeout = 5000;`
3. **DNS Validation Engine (`services/dns_validator.py`):**
   - **FQDN Normalization:** Accepts relative subdomain (`www`), apex marker (`@` or empty string), or full name (`www.example.com` / `www.example.com.`); normalizes cleanly against the Hosted Zone's `domain_name` and rejects records outside the zone suffix (e.g., creating `foo.other.com` inside `example.com` returns `422`).
   - **Label Rules:** Supports standard alphanumeric labels plus leading underscores (`_dmarc`, `_sip._tcp`, `selector._domainkey`) and wildcard leftmost label (`*.example.com`).
   - **Type-Specific Validators:**
     - `A`: `ipaddress.IPv4Address`
     - `AAAA`: `ipaddress.IPv6Address`
     - `CNAME`: Single value only; valid hostname; cannot be created at zone apex when `NS` exists.
     - `TXT`: Non-empty string, normalizes/preserves quoted segments (max 4096 chars total).
     - `MX`: `<int 0..65535> <valid_hostname>`
     - `NS`: Valid hostname(s)
     - `PTR`: Valid hostname(s)
     - `SRV`: `<int 0..65535> <int 0..65535> <int 0..65535> <valid_hostname>`
     - `CAA`: `<int 0..255> (issue|issuewild|iodef) "<non-empty-value>"`

---

## 5. Design System & Visual Direction (AWS Console / Cloudscape Fidelity)

### 5.1 Design Approach Decision
We will implement **`components/ui/` using Tailwind CSS + Radix UI primitives strictly styled to AWS Cloudscape Design System (Visual Refresh) specifications**, rather than importing `@cloudscape-design/components` directly.
- **Why:** Cloudscape React components require client-only rendering across entire layout trees, conflict with Next.js App Router RSC patterns, and do not provide the AWS Unified Console Top Bar or AWS Sign-In screen. Implementing Cloudscape's exact visual tokens, layout proportions, and interaction mechanics via Tailwind + Radix gives 100% AWS visual fidelity, clean RSC boundaries, full Dark Mode CSS-variable support, and zero hydration friction.
- **Anti-Slop Rules:** Zero decorative gradients, zero glowing cards, zero marketing hero blobs, zero generic SaaS rounded-2xl cards with drop shadows. Depth comes solely from crisp `1px` hairline borders (`#d5dbdb`), tonal surface stepping (`#f2f3f3` canvas -> `#ffffff` container), high-information-density typography, and exact AWS semantic colors.

### 5.2 Color Token System

| Semantic Token | Light Mode (Default) | Dark Mode (Bonus) | Usage |
|---|---|---|---|
| `--aws-nav-bg` | `#0f141a` | `#0f141a` | Top AWS global console header bar |
| `--aws-nav-border` | `#2a3441` | `#2a3441` | Header divider & search input border |
| `--aws-canvas-bg` | `#f2f3f3` | `#0f1b2a` | Main workspace background behind containers |
| `--aws-surface-bg` | `#ffffff` | `#161e2d` | Cards, tables, sidebar, drawers, modals |
| `--aws-surface-alt` | `#fafafa` | `#1b2537` | Table header background, expandable detail panels |
| `--aws-border-default` | `#d5dbdb` | `#2d3a4f` | Card & table hairline borders |
| `--aws-border-input` | `#7d8998` | `#5f6b7a` | Text inputs, checkboxes, radio controls |
| `--aws-text-primary` | `#000716` | `#fbfbfb` | Headings, table primary cells, labels |
| `--aws-text-secondary` | `#414d5c` | `#b8c4d4` | Subtitles, metadata keys, breadcrumbs |
| `--aws-text-muted` | `#5f6b7a` | `#8d99a8` | Placeholders, helper text, pagination info |
| `--aws-primary` | `#0972d3` | `#539fe5` | Primary action buttons (`Create record`), links, active tabs |
| `--aws-primary-hover` | `#033160` | `#7eb8ee` | Primary CTA & link hover state |
| `--aws-accent-aws` | `#ff9900` | `#ff9900` | Subtle AWS Console sign-in & brand highlight only |
| `--aws-status-success` | `#037f0c` | `#2ea043` | Public hosted zone badge, success Flashbar |
| `--aws-status-danger` | `#d91515` | `#f85149` | Delete confirmation, validation errors |
| `--aws-status-warning` | `#8d6605` | `#d29922` | Apex NS warning banner, caution alerts |

### 5.3 Typography & Density
- **UI Sans:** `Open Sans` (via `next/font/google` matching Amazon Ember geometric-humanist metrics), fallback `system-ui, sans-serif`.
- **Technical Monospace:** `JetBrains Mono` for Hosted Zone IDs (`Z04829103ABC`), ARNs, IPv4/IPv6 addresses, FQDNs, BIND exports, and tabular numeric counters (`font-variant-numeric: tabular-nums`).
- **Scale & Density:** Page titles `20px–22px` (`font-bold`), section headings `16px–18px` (`font-bold`), table body & form controls `13px–14px`, compact `36px–40px` table row heights with `1px` bottom dividers (`#eaeded`), crisp `8px` container radius and `20px` pill primary/secondary buttons (matching AWS Cloudscape Visual Refresh).

### 5.4 Shell Anatomy
1. **Top Global AWS Bar (`44px` height, `#0f141a`):**
   - Left: AWS Smile/Cube mark + **Services** waffle trigger (mocked quick switcher showing Route 53 active), Global Console Search input (`Search [Alt+S]`).
   - Right: Mocked CloudShell/Notifications icons, **Global** region indicator (locked with tooltip explaining Route 53 is a global AWS service), Dark/Light toggle, **Account Dropdown** (`acme-prod-dns (1234-5678-9012)` | IAM Principal | Sign out).
2. **Collapsible Left Sidebar (`240px` expanded / `44px` collapsed):**
   - Header: `Route 53`
   - Navigation groups matching real Route 53:
     - `Dashboard` (`/dashboard`)
     - **DNS management**: `Hosted zones` (`/hosted-zones` — primary)
     - **Traffic management**: `Traffic policies` (`/traffic-policies`)
     - **Availability**: `Health checks` (`/health-checks`)
     - **Resolver**: `Resolver` (`/resolver`)
     - **Profiles**: `Profiles` (`/profiles`)
   - Bottom subtle sandbox metadata block: Mocked Account ID & Read/Write IAM status.
3. **Workspace Frame:**
   - Top Breadcrumb bar (`Route 53 > Hosted zones > acme-cloud.io`).
   - Top **Flashbar** area (inline AWS blue/green/red full-width alert banner above page header).
   - Main content canvas (`max-w-[1600px]`, `20px` padding, `#f2f3f3`).
