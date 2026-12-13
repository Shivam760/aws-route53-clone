# AWS Route 53 Clone

A functional full-stack clone of the **AWS Route 53 Management Console** built with **Next.js (App Router, TypeScript)**, **FastAPI**, and **SQLite**.

> **Scope Note:** This application recreates the AWS Route 53 user experience, navigation, and persistent Hosted Zone / DNS Record workflows. No actual AWS API calls (`boto3`) or live DNS resolution queries are executed.

---

## 1. Project Overview

- **Mocked AWS Console Authentication:** IAM User and Root User sign-in backed by PBKDF2-HMAC-SHA256 password verification, persistent SQLite sessions, `HttpOnly` cookies, and server-side logout revocation.
- **Hosted Zones Management:** Create (`Public` or `Private` with mocked VPC association), view, search, filter, sort, paginate, edit description/VPC, and cascade-delete Hosted Zones (auto-provisioning 4 simulated `*.awsdns-*` nameservers and an apex `NS` record on creation).
- **DNS Records Management (All 9 Types):** Full CRUD with type-aware structured form controls and backend validation for **`A`**, **`AAAA`**, **`CNAME`**, **`TXT`**, **`MX`**, **`NS`**, **`PTR`**, **`SRV`**, and **`CAA`**, including FQDN normalization, apex `CNAME` conflict prevention, duplicate RRSet checks, search across names/types/values, type filter chips, and pagination.
- **Route 53 Dashboard & Domain Lookup:** Live SQLite resource summary (`Hosted zones`, `DNS record sets`, `Traffic policies`, `Health checks`), quick `Register domain -> Check` availability lookup, and audit-log **Notifications** table.
- **Simulated Console Sections:** SQLite-backed software simulations for **Health Checks** (HTTP/HTTPS/TCP monitors + status toggle) and **Traffic Policies** (versioned JSON documents), live seeded VPC list + endpoint placeholder on **Resolver**, and AWS empty-state placeholder on **Profiles**.
- **Bonus Capabilities:**
  - **Export Hosted Zone:** Download any Hosted Zone and its records as structured **JSON** or a standard **BIND `.zone`** file.
  - **Import from BIND Zone Files:** Upload or paste BIND zone records with dry-run syntax/DNS validation, line-numbered error reporting, conflict strategy (`skip` / `overwrite`), and a pre-commit preview table.
  - **Bulk DNS Record Operations:** Multi-row selection for **Bulk Edit TTL** (with pre-apply TTL preview) and **Bulk Delete** (with record preview, protected apex `NS` guard, and `"delete"` confirmation).
  - **Dark Mode:** Light/Dark AWS Console theme toggle persisted in `localStorage`.
  - **Quick Search Shortcut:** `Alt+S` focuses the global topbar search bar; `Esc` closes modals/drawers/menus.

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, TypeScript (`strict: true`), Tailwind CSS v4, TanStack Query, Zod, Lucide Icons, Vitest + Testing Library |
| Backend | Python 3.12+ / 3.13, FastAPI, SQLAlchemy 2.x (`Mapped[]`), Pydantic v2, Alembic, Ruff, Mypy, Pytest + HTTPX |
| Database | SQLite 3 (`PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, `PRAGMA busy_timeout = 5000`) |

---

## 3. Architecture Overview

```text
Browser (Next.js App Router)
   │  Same-origin /api/v1/* requests + HttpOnly cookie (r53_session)
   ▼
Next.js Rewrite Proxy (BACKEND_INTERNAL_URL)
   │  HTTP forwarding
   ▼
FastAPI (/api/v1/*)
   ├── Endpoints (thin HTTP/Pydantic boundary)
   ├── Services (AuthService, HostedZoneService, DnsRecordService, dns_validator)
   └── SQLAlchemy 2.x + Alembic ──▶ SQLite DB (WAL + Foreign Keys ON)
```

Detailed architecture documents:
- [Requirements Traceability](docs/requirements-traceability.md)
- [System Architecture & Design System](docs/architecture.md)
- [Database Schema](docs/database-schema.md)
- [API Documentation](docs/api-documentation.md)
- [Implementation Plan](docs/implementation-plan.md)

---

## 4. Project Structure

```text
route53-clone/
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── login/                   # AWS-style Sign-In page
│   │   │   └── (console)/               # Protected Console Shell routes
│   │   │       ├── dashboard/           # Route 53 Dashboard, domain check & audit notifications
│   │   │       ├── hosted-zones/        # Hosted Zones list, [zoneId] records & create-record page
│   │   │       ├── traffic-policies/    # SQLite-backed Traffic Policies (JSON + versioning)
│   │   │       ├── health-checks/       # SQLite-backed simulated Health Checks
│   │   │       ├── resolver/            # Live seeded VPCs + Coming Soon endpoints
│   │   │       └── profiles/            # Coming Soon AWS empty-state table
│   │   ├── components/
│   │   │   ├── layout/                  # AwsTopNav, Route53Sidebar, ConsoleShell, Breadcrumbs
│   │   │   ├── hosted-zones/            # HostedZonesTable, Create/Edit/Delete Zone modals
│   │   │   ├── dns-records/             # ZoneSummaryCard, RecordsTable, RecordFormDrawer, DeleteRecordModal
│   │   │   └── ui/                      # Button, Input, Select, DataTable, FilterBar, Pagination, Modal, Drawer, Flashbar
│   │   ├── features/                    # AuthProvider, LoginForm, TanStack Query hooks, Zod/type validators
│   │   ├── hooks/                       # useFlashbar
│   │   ├── lib/                         # apiClient, formatters, cn
│   │   └── types/                       # Strict TypeScript API & domain types
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/            # health, auth, audit_logs, hosted_zones, dns_records, health_checks, traffic_policies
│   │   ├── core/                        # config, security, exceptions
│   │   ├── db/                          # base, session (SQLite PRAGMAs), seed
│   │   ├── models/                      # SQLAlchemy 2.x models
│   │   ├── schemas/                     # Pydantic v2 schemas
│   │   ├── services/                    # Business logic & DNS type validators
│   │   └── main.py
│   ├── alembic/                         # Database migrations
│   ├── tests/                           # Pytest unit & integration suites
│   └── pyproject.toml
├── docs/                                # Architecture, schema, API, and traceability docs
├── scripts/                             # dev.ps1, seed.py
├── AGENTS.md
├── .env.example
└── docker-compose.yml
```

---

## 5. Local Setup Instructions

### Prerequisites
- Python 3.12+ (verified on Python 3.13)
- Node.js 20+ / 22+ / 24+ and npm

### Backend (FastAPI + SQLite)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1    # macOS/Linux: source .venv/bin/activate
pip install -e ".[dev]"
alembic upgrade head
python ..\scripts\seed.py
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- FastAPI Swagger UI: `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/api/v1/health`

### Frontend (Next.js)

```powershell
cd frontend
npm install
npm run dev
```

- Web Console: `http://127.0.0.1:3000`
- Or run both together on Windows: `.\scripts\dev.ps1`

---

## 6. Environment Variables

See [.env.example](.env.example) for the full template:

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./data/route53.db` | SQLite file path (use absolute path on mounted volume in production) |
| `SESSION_SECRET_KEY` | `dev-secret-change-in-production` | Secret key for session configuration |
| `SESSION_COOKIE_NAME` | `r53_session` | `HttpOnly` session cookie name |
| `SESSION_COOKIE_SECURE` | `false` | Set `true` over HTTPS in production |
| `SESSION_TTL_HOURS` | `168` | Session lifetime (default 7 days) |
| `CORS_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Allowed frontend origins |
| `SEED_DEMO_DATA` | `true` | Auto-seeds demo account, VPCs, and sample zones if empty |
| `DEMO_ACCOUNT_ID` | `123456789012` | Mocked 12-digit AWS account ID |
| `DEMO_ACCOUNT_ALIAS` | `acme-prod-dns` | Mocked AWS account alias |
| `DEMO_IAM_PASSWORD` | `Route53DemoUser!` | Demo IAM user password |
| `DEMO_ROOT_PASSWORD` | `Route53DemoRoot!` | Demo Root user password |
| `NEXT_PUBLIC_API_BASE` | `/api/v1` | Browser API base path |
| `BACKEND_INTERNAL_URL` | `http://127.0.0.1:8000` | Next.js rewrite destination for `/api/v1/*` |

---

## 7. Database Schema

SQLite enforces `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, and `PRAGMA busy_timeout = 5000` on every connection.

- `aws_accounts`: Mocked AWS account metadata (`id`, `account_alias`, `organization_id`, `billing_plan`, `created_at`).
- `iam_users`: Mocked IAM User & Root principals (`id`, `account_id`, `username`, `email`, `principal_type`, `arn`, `password_hash`, `is_active`).
- `user_sessions`: Persistent SQLite sessions (`id`, `token_hash`, `user_id`, `expires_at`, `revoked_at`, `created_at`, `last_seen_at`).
- `mock_vpcs`: Mocked VPCs for Private Hosted Zones (`id`, `account_id`, `region`, `name`, `cidr_block`).
- `hosted_zones`: Hosted Zones (`id` `Z...`, `account_id`, `domain_name`, `zone_type`, `comment`, `vpc_id`, `vpc_region`, `name_servers_json`, `caller_reference`, `created_at`, `updated_at`).
- `dns_records`: DNS RRSets (`id`, `hosted_zone_id` FK `ON DELETE CASCADE`, `name`, `record_type`, `ttl`, `routing_policy`, `is_system_default`, `created_at`, `updated_at`).
- `dns_record_values`: Normalized JSON-exported record target values (`id`, `record_id` FK `ON DELETE CASCADE`, `value`, `sort_order`).
- `audit_logs`: Audit log for auth, zone, and record mutations.

---

## 8. API Endpoint Overview

| Method & Path | Auth | Description |
|---|---|---|
| `GET /api/v1/health` | Public | Database readiness & SQLite FK status |
| `GET /api/v1/auth/mock-context` | Public | Demo sandbox account & credential hints |
| `POST /api/v1/auth/login` | Public | Verify credentials, persist SQLite session, set `HttpOnly` cookie |
| `POST /api/v1/auth/logout` | Required | Revoke SQLite session and clear cookie |
| `GET /api/v1/auth/me` | Required | Current IAM/Root user, mocked AWS account, and VPC list |
| `GET /api/v1/hosted-zones` | Required | Paginated Hosted Zones (`search`, `zone_type`, `sort_by`, `sort_order`) |
| `POST /api/v1/hosted-zones` | Required | Create Hosted Zone + auto-provision 4 NS & apex `NS` record |
| `GET /api/v1/hosted-zones/{zone_id}` | Required | Get Hosted Zone details (`403` cross-account, `404` missing) |
| `PATCH /api/v1/hosted-zones/{zone_id}` | Required | Update comment or Private VPC association |
| `DELETE /api/v1/hosted-zones/{zone_id}` | Required | Delete Hosted Zone & cascade child DNS records |
| `GET /api/v1/hosted-zones/{zone_id}/export` | Required | Export Hosted Zone (`format=json` or `format=bind`) |
| `POST /api/v1/hosted-zones/{zone_id}/import-bind` | Required | Validate/preview (`dry_run=true`) or commit BIND zone import |
| `GET /api/v1/hosted-zones/{zone_id}/records` | Required | Paginated DNS Records (`search`, `record_type`, `sort_by`, `sort_order`) |
| `POST /api/v1/hosted-zones/{zone_id}/records` | Required | Create DNS Record with type-aware validation & apex CNAME checks |
| `GET /api/v1/hosted-zones/{zone_id}/records/{record_id}` | Required | Get single DNS Record |
| `PATCH /api/v1/hosted-zones/{zone_id}/records/{record_id}` | Required | Update DNS Record name, TTL, or values |
| `DELETE /api/v1/hosted-zones/{zone_id}/records/{record_id}` | Required | Delete DNS Record (`confirm_system_default=true` for apex NS) |
| `POST /api/v1/hosted-zones/{zone_id}/records/bulk-ttl` | Required | Bulk update TTL for selected records |
| `POST /api/v1/hosted-zones/{zone_id}/records/bulk-delete` | Required | Bulk delete selected records (with apex NS protection) |
| `GET /api/v1/audit-logs` | Required | Paginated SQLite console activity logs (`search`, `page`, `page_size`) |
| `GET / POST / PATCH / DELETE /api/v1/health-checks` | Required | Simulated endpoint health check monitors persisted in SQLite |
| `GET / POST / PATCH / DELETE /api/v1/traffic-policies` | Required | Versioned JSON routing policy documents persisted in SQLite |

---

## 9. Authentication Details

- Login validates password hashes (PBKDF2-HMAC-SHA256) against SQLite `iam_users` and creates a SHA-256 hashed session token in `user_sessions`.
- Browser requests send `r53_session` automatically as an `HttpOnly`, `SameSite=Lax` cookie through Next.js's same-origin `/api/v1/*` proxy. Tokens are **never** stored in `localStorage`.
- `src/middleware.ts` protects console routes at the edge, while `AuthProvider` verifies session validity against `/api/v1/auth/me` and handles `401` expiry redirects.

---

## 10. Demo Login Credentials

Configured via `.env` (defaults shown below):

| Mode | Account ID / Alias | Username / Email | Password |
|---|---|---|---|
| **IAM User** | `acme-prod-dns` (or `123456789012`) | `dns-admin` | `Route53DemoUser!` |
| **Root User** | *(not required)* | `root@acme-cloud.io` | `Route53DemoRoot!` |

The `/login` page also includes 1-click **"Fill IAM (dns-admin)"** and **"Fill Root"** buttons backed by `GET /api/v1/auth/mock-context`.

---

## 11. Testing & Code Quality Commands

### Backend (`backend/`)
```powershell
.\.venv\Scripts\pytest.exe -v
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\ruff.exe format --check .
.\.venv\Scripts\mypy.exe app
```

### Frontend (`frontend/`)
```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

---

## 12. Deployment Instructions

### Durable SQLite Storage Requirement
> **CRITICAL:** Ephemeral container filesystems (such as standard serverless functions or unmounted container `/tmp`) **wipe SQLite data on redeploy or restart**. Production deployments **must** mount a persistent disk/volume to `/app/data` and point `DATABASE_URL=sqlite:////app/data/route53.db`.

### Option A: Docker Compose (Recommended Self-Hosted)
`docker-compose.yml` configures a persistent Docker named volume (`sqlite_data:/app/data`) for FastAPI and runs Next.js standalone (`node server.js`) proxying `/api/v1/*` to `http://backend:8000`:

```bash
SESSION_SECRET_KEY="<generate-long-random-secret>" docker compose up --build -d
```

### Option B: Split Cloud Hosting (e.g., Vercel + Render / Railway / Fly.io)
1. **Backend (Render / Railway / Fly.io):**
   - Deploy `backend/Dockerfile` as a Web Service.
   - Attach a **Persistent Disk / Volume** mounted at `/app/data`.
   - Set env vars: `DATABASE_URL=sqlite:////app/data/route53.db`, `SESSION_SECRET_KEY`, `SESSION_COOKIE_SECURE=true` (when served behind HTTPS), `CORS_ORIGINS=https://<your-frontend-domain>`.
2. **Frontend (Vercel or Docker):**
   - Set Root Directory to `frontend`.
   - Set `BACKEND_INTERNAL_URL=https://<your-backend-domain>` and `NEXT_PUBLIC_API_BASE=/api/v1`.
   - If running `next build` with `output: "standalone"` outside Vercel, serve via `node .next/standalone/server.js`.
