# Staged Implementation Plan

> **Project:** AWS Route 53 Clone  
> **Strategy:** Vertical slices built backend-first with automated tests, followed by the AWS Console shell, core Route 53 workflows, bonus features, end-to-end browser verification, and deployment.

---

## Stage Overview

```mermaid
flowchart LR
    S0["Stage 0: Repo & Tooling"] --> S1["Stage 1: SQLite & Core Backend"]
    S1 --> S2["Stage 2: Mock Auth & AWS Context"]
    S2 --> S3["Stage 3: Zones & DNS Records API"]
    S3 --> S4["Stage 4: Console Shell & Auth UI"]
    S4 --> S5["Stage 5: Hosted Zones & Records UX"]
    S5 --> S6["Stage 6: Bonus & E2E Testing"]
    S6 --> S7["Stage 7: Docs & Live Hosting"]
```

---

## Stage 0 — Repository Bootstrap, Agent Skills & Environment Setup
**Goal:** Establish the full repository layout, environment templates, developer scripts, and engineering guardrails before writing feature code.

- **Deliverables:**
  - Install requested workspace skills into `.agents/` (or global skills scope per user preference):
    - `frontend-design`, `frontend-design-deslop`, `vercel-react-best-practices`, `web-design-guidelines`, `fastapi`, `webapp-testing`
  - Create root files: `.env.example`, `.gitignore`, `AGENTS.md`, `docker-compose.yml`, `scripts/dev.ps1` / `scripts/seed.py`.
  - Initialize `backend/pyproject.toml` (FastAPI, Uvicorn, SQLAlchemy 2.x, Alembic, Pydantic v2, pytest, httpx, ruff).
  - Initialize `frontend/` via Next.js App Router + TypeScript + Tailwind CSS + Radix UI primitives + TanStack Query + Zod + Lucide icons.
- **Exit Criteria:**
  - `backend/` virtual environment starts Uvicorn cleanly on `:8000`.
  - `frontend/` dev server starts cleanly on `:3000`.
  - `AGENTS.md` codifies project conventions, API rules, and Route 53 UX principles.

---

## Stage 1 — Backend Core, SQLite Hardening & Alembic Migrations
**Goal:** Stand up persistent SQLite storage with foreign key cascades, WAL mode, Alembic schema versioning, and idempotent seed data.

- **Deliverables:**
  - `backend/app/core/config.py`, `core/exceptions.py`, `core/security.py`
  - `backend/app/db/base.py`, `db/session.py` (enforcing `PRAGMA foreign_keys=ON`, `PRAGMA journal_mode=WAL`, `PRAGMA busy_timeout=5000`)
  - All ORM models (`aws_accounts`, `iam_users`, `user_sessions`, `mock_vpcs`, `hosted_zones`, `dns_records`, `dns_record_values`, `audit_logs`)
  - `alembic/versions/0001_initial_schema.py`
  - `backend/app/db/seed.py` (idempotent seed: 1 account, 2 users, 2 VPCs, 4 hosted zones, 25+ records across all 9 types)
  - `GET /api/v1/health`
- **Verification Gate:**
  - `alembic upgrade head` succeeds from an empty database.
  - Seed script runs twice idempotently without duplicate key failures.
  - `GET /api/v1/health` confirms `"foreign_keys_enabled": true`.

---

## Stage 2 — Mock Authentication & AWS Account Context API
**Goal:** Implement persistent cookie + bearer session authentication and mocked AWS account/IAM/VPC context.

- **Deliverables:**
  - `backend/app/schemas/auth.py`
  - `backend/app/services/auth_service.py`
  - `backend/app/api/v1/deps.py` (`get_current_user`)
  - `backend/app/api/v1/endpoints/auth.py` (`/login`, `/logout`, `/me`, `/mock-context`)
  - `backend/tests/conftest.py` & `backend/tests/test_auth.py`
- **Verification Gate:**
  - `pytest tests/test_auth.py` passes covering: IAM login, Root login, invalid password `401`, cookie/token persistence, logout session revocation, and expired session rejection.

---

## Stage 3 — Hosted Zones, DNS Validation Engine & Records CRUD API
**Goal:** Complete the core Route 53 backend API with strict validation for all 9 record types and full search/filter/pagination.

- **Deliverables:**
  - `backend/app/services/dns_validator.py` (strict parsers & validators for `A`, `AAAA`, `CNAME`, `TXT`, `MX`, `NS`, `PTR`, `SRV`, `CAA`, plus FQDN normalization & apex CNAME check)
  - `backend/app/services/hosted_zone_service.py` (auto-assign 4 `*.awsdns-*` nameservers + apex `NS` record on creation, pagination/search/filter/sort, cascade delete)
  - `backend/app/services/dns_record_service.py` (CRUD, duplicate RRSet conflict `409`, system `NS` protection flag, pagination/search/filter across `dns_record_values`)
  - `backend/app/api/v1/endpoints/hosted_zones.py` & `dns_records.py`
  - `backend/tests/test_hosted_zones.py` & `backend/tests/test_dns_records.py`
- **Verification Gate:**
  - `pytest` passes 100% with positive and negative test cases for every single one of the 9 DNS record types, apex CNAME conflict, duplicate RRSet `409`, outside-zone FQDN `422`, and SQLite cascade deletion verification.

---

## Stage 4 — Frontend Foundation, AWS Console Shell & Login UX
**Goal:** Build the unmistakable AWS Management Console / Route 53 visual shell, design system primitives, authentication flow, and all 5 placeholder pages.

- **Deliverables:**
  - Tailwind theme & CSS custom properties matching AWS Cloudscape Visual Refresh (`globals.css`)
  - `src/components/ui/*` primitives (`Button`, `Input`, `Select`, `Badge`, `Container`, `KeyValueGrid`, `DataTable`, `FilterBar`, `Pagination`, `Modal`, `Drawer`, `Flashbar`, `CopyButton`)
  - `next.config.ts` `/api/v1/*` proxy rewrite + `src/middleware.ts` route protection
  - `src/lib/apiClient.ts`, `src/features/auth/*`, `src/hooks/useFlashbar.ts`
  - `src/components/layout/*` (`AwsTopNav`, `Route53Sidebar`, `Breadcrumbs`, `ComingSoonPanel`)
  - Routes: `/`, `/login`, `/dashboard`, `/traffic-policies`, `/health-checks`, `/resolver`, `/profiles`
- **Verification Gate:**
  - Unauthenticated visit to `/hosted-zones` redirects to `/login`.
  - Signing in via IAM or Root demo credentials persists across hard browser refresh (`F5`).
  - Logout invalidates session and returns to `/login`.
  - All 5 placeholder sections render clean AWS-styled "Coming Soon" panels.

---

## Stage 5 — Hosted Zones & DNS Records Core Route 53 Workbench
**Goal:** Deliver the primary Hosted Zones and DNS Records CRUD experience matching AWS Route 53 workflows.

- **Deliverables:**
  - `src/features/hosted-zones/*` & `src/components/hosted-zones/*`
    - `/hosted-zones`: Searchable, filterable (`All`/`Public`/`Private`), sortable, paginated Hosted Zones table + Create Hosted Zone modal (Public/Private cards + VPC selector) + Edit modal + typed-confirm `"delete"` Delete modal.
  - `src/features/dns-records/*` & `src/components/dns-records/*`
    - `/hosted-zones/[zoneId]`: Expandable Zone Details summary card (4 Name servers w/ one-click copy, Zone ID, Type, Record count, Comment) + Records table (search across name/type/value, record type filter dropdown + token chips, page size selector, pagination) + Create/Edit Record slide-over drawer (subdomain prefix + `.domain` suffix preview, dynamic per-type value helper & multi-line textarea, TTL presets + unit selector, client & server inline error feedback) + Delete Record modal (with system apex `NS` protection prompt).
  - Top Flashbar notifications on every Create / Edit / Delete action.
- **Verification Gate:**
  - Full CRUD round-trip for Hosted Zones and all 9 DNS Record types verified manually and persisted across browser + backend restarts.
  - URL query params preserve search/filter/pagination state on refresh.

---

## Stage 6 — Bonus Features, Visual Audit & End-to-End Verification
**Goal:** Implement high-value optional Route 53 capabilities and run thorough automated E2E + UI fidelity audits.

- **Deliverables:**
  - Backend `services/bind_service.py` + endpoints for BIND import (`POST .../import-bind`) and JSON/BIND export (`GET .../export`).
  - Bulk Delete endpoints and UI multi-select checkboxes + Bulk Delete confirmation modals.
  - Dark Mode toggle (`useTheme`) with full AWS dark palette CSS tokens.
  - Keyboard shortcuts (`/` & `Alt+S` search focus, `Esc` close modals/drawers, `?` help dialog).
  - Playwright / `webapp-testing` E2E test suite verifying Login -> Create Zone -> Create/Edit/Search/Filter/Delete Records -> Export/Import -> Delete Zone.
- **Verification Gate:**
  - `pytest` (backend) + `tsc --noEmit` + `npm run build` (frontend) + Playwright E2E suite all pass with zero console or hydration errors.

---

## Stage 7 — Documentation, Containerization & Live Hosted Demo
**Goal:** Finalize repository documentation, Docker setup, and deploy a publicly accessible demo link.

- **Deliverables:**
  - Complete `README.md` (Setup instructions, Architecture overview, Database schema, API overview, Demo credentials, Live link).
  - Verified `docker-compose.yml` for one-command local startup (`frontend` + `backend` + persistent SQLite volume).
  - Live hosted deployment (e.g., Next.js on Vercel + FastAPI with persistent SQLite volume on Render/Railway/Fly.io) with smoke test against `/api/v1/health` and live browser flow.
- **Exit Criteria:**
  - Fresh clone runs cleanly following `README.md` alone.
  - Hosted working link opens cleanly, persists changes across reloads, and meets every PDF evaluation criterion.
