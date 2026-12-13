# AGENTS.md — Persistent Engineering Instructions

This file defines mandatory project rules for all contributors and AI coding agents working on the **AWS Route 53 Clone** monorepo.

---

## 1. Non-Negotiable Core Rules

1. **Never implement core functionality using static fake data.**
   Hosted Zones, DNS Records, and authentication sessions must never rely on hardcoded arrays or client-side mock stores.
2. **Hosted Zones and DNS Records must use SQLite.**
   All persistent domain entities (`aws_accounts`, `iam_users`, `user_sessions`, `mock_vpcs`, `hosted_zones`, `dns_records`, `dns_record_values`, `audit_logs`) must be stored in and queried from SQLite via SQLAlchemy + Alembic.
3. **Frontend and backend must communicate through real API endpoints.**
   Every read, search, filter, sort, pagination, and mutation in the Next.js frontend must call FastAPI `/api/v1/*` endpoints via the central typed API client (`frontend/src/lib/apiClient.ts`).
4. **Never make actual AWS or DNS infrastructure calls.**
   Do not use `boto3`, AWS SDKs, live DNS resolvers (`dnspython` queries to public servers), or cloud API calls. AWS Accounts, IAM users, Organizations, Billing, and VPCs are mocked in SQLite; DNS records are modeled and validated in software only.
5. **Keep components small and reusable.**
   Extract shared AWS Console UI primitives into `frontend/src/components/ui/` and layout pieces into `frontend/src/components/layout/`. Feature views compose primitives instead of duplicating markup.
6. **Avoid giant files and duplicated code.**
   Split complex views and services into focused modules (`features/`, `services/`, `schemas/`). Keep routers thin (HTTP/schema layer only) and business logic inside `backend/app/services/`.
7. **Add tests for important business logic.**
   Backend DNS record validators (all 9 record types), RRSet conflict checks, cascade deletions, auth sessions, and frontend UI/utility tests must have automated `pytest` and `vitest` coverage.
8. **Keep documentation updated.**
   Any schema, endpoint, route, or architecture change must be reflected in `docs/database-schema.md`, `docs/api-documentation.md`, `docs/architecture.md`, and `README.md`.
9. **Follow the assignment rather than inventing unnecessary features.**
   Prioritize complete, faithful execution of Authentication, Hosted Zones CRUD, DNS Records CRUD (A, AAAA, CNAME, TXT, MX, NS, PTR, SRV, CAA), Route 53 UX (tables, search, filters, pagination, modals, notifications), and placeholder Coming Soon sections before optional extras.

---

## 2. Technical Standards

### Frontend (`frontend/`)
- **Stack:** Next.js App Router, strict TypeScript (`"strict": true`, no `any`), Tailwind CSS, Radix UI primitives, TanStack Query, Zod.
- **Visual Direction:** Authentic AWS Management Console / Cloudscape Visual Refresh aesthetic — restrained `#0f141a` top header, `#f2f3f3` canvas, `#ffffff` bordered containers (`1px solid #d5dbdb`), `#0972d3` primary controls, compact tabular data density, monospace for Zone IDs/FQDNs/IPs/TTLs.
- **Anti-Slop Rule:** Zero purple gradients, glassmorphism, decorative blobs, emojis in UI chrome, oversized hero cards, or fake analytics charts.
- **Quality Checks:** `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` must pass.

### Backend (`backend/`)
- **Stack:** Python 3.12+, FastAPI, SQLAlchemy 2.x (typed `Mapped[]` models), Pydantic v2, Alembic, pytest + httpx.
- **SQLite Safety:** Always keep `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, and `PRAGMA busy_timeout = 5000` active on every database connection.
- **Quality Checks:** `pytest` and `ruff check .` must pass.
