# PrivGuard v2

**Privacy-preserving incident intelligence, with a human-supervised "agent court".**

[![CI](https://github.com/trinnode/PrivGuard-v2/actions/workflows/ci.yml/badge.svg)](https://github.com/trinnode/PrivGuard-v2/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-157F6C.svg)](LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000.svg?logo=nextdotjs)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6.svg?logo=typescript)](https://www.typescriptlang.org)
[![Prisma 7](https://img.shields.io/badge/Prisma-7-5A67D8.svg?logo=prisma)](https://www.prisma.io)

PrivGuard helps Nigerian university students document digital privacy violations, classify the psychological and tangible harms they suffered, and turn individual reports into aggregate intelligence — without making the reporter's identity the price of participation.

> **Documentation status.** This README describes the shipped v2 build: schema, core libraries, services, actions, agent court, staff pages, export route, and tests. Items still marked *(planned)* are future enhancements, not deployed behaviour.

---

## Product vision

A student who has been doxxed, impersonated, stalked, or blackmailed should be able to:

1. file a structured report **without proving who they are**;
2. keep control over whether their identity is ever revealed, with a decision that a human revises — never an algorithm;
3. receive practical, context-appropriate support (the legacy FUT Minna resource library);
4. contribute to a dataset that reveals patterns across incidents, while the dataset itself stays non-identifying.

The system is the v2 rewrite of the Django application documented in `RAGNER` (see [What changed from v1](#what-changed-from-v1)). The academic context — Federal University of Technology, Minna; the adapted harm taxonomy; `PRG-` reference codes; the concealment (identity-concealment) workflow — carries forward. The implementation does not.

### Why the rewrite

- **Privacy was a feature in v1; it is now the storage model.** v1 stored IP-derived hashes and tied reports to accounts. v2 never persists a raw reporter token, uses keyed HMAC pseudonyms and keyed content fingerprints, and keeps aggregate analytics free text-free.
- **Correlation must not require identity.** v2 introduces `ReporterIdentity` (an HttpOnly-cookie-backed pseudonym), keyed fingerprints, and duplicate detection that runs on hashed/normalised data inside the server.
- **Intelligence needs supervision.** v1 had dashboards; v2 adds a six-role "agent court" whose verdicts are advisory only and always land in a human review queue.
- **One language, one runtime.** The Django/Python stack (plus a separate Docusaurus site, WhiteNoise, Gunicorn, ReportLab, Locust) is replaced by a single Next.js/TypeScript application using the same language for schema, validation, UI, and rules. See [ADR 0001](docs/adr/0001-no-python-nextjs.md).
- **Modern Prisma driver adapter** instead of a generated binary engine, pinned to a stable release — see [ADR 0004](docs/adr/0004-prisma-7-stable-not-rc.md).

---

## Quick start

Prerequisites: **Node.js 22+**, **Docker** (for PostgreSQL), Git. No Python, no virtualenv, no Gunicorn.

```bash
git clone https://github.com/trinnode/PrivGuard-v2.git
cd PrivGuard-v2
docker compose up -d          # PostgreSQL 17 only; the app runs on the host
cp .env.example .env          # then set the four secrets — see below
npm install
npm run db:generate           # generates src/generated/prisma (gitignored)
npm run db:migrate            # prisma migrate dev (local)
npm run db:seed               # tsx prisma/seed.ts — 9 tags + 12 support resources
npm run dev                   # http://localhost:3000
```

`docker-compose.yml` defines **only** the database service (`postgres:17-alpine`, user/password/db `privguard`, port `5432`, named volume `privguard_pgdata`). There is no application container and no reverse proxy in the repository — production deployment must supply those.

To create an administrator: sign up normally, then run `npx tsx scripts/promote-admin.ts <email>`. The seed script is idempotent (`upsert`) and seeds 12 support resources — the v1 library had 27, so import the rest before a public launch.

Generate the four cryptographic secrets before first run:

```bash
openssl rand -hex 32   # IDENTITY_SECRET
openssl rand -hex 32   # FINGERPRINT_SECRET
openssl rand -hex 32   # AUDIT_IP_SALT
openssl rand -hex 32   # BETTER_AUTH_SECRET
```

They must be distinct. See [RUNBOOK § Secret rotation](docs/RUNBOOK.md) before ever rotating them in production.

---

## Environment variables

`src/lib/env.ts` validates the server block lazily with Zod (so `next build` can statically analyse pages). Secrets must be **at least 32 characters**. Validation is cached per process: restart the process after changing any value.

| Variable | Purpose | Default | Required |
| --- | --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection string used by `@prisma/adapter-pg` | — | **Yes** |
| `BETTER_AUTH_SECRET` | Better Auth signing/encryption secret | — | **Yes** (≥32 chars) |
| `BETTER_AUTH_URL` | Better Auth base URL and trusted origin | `http://localhost:3000` | No |
| `IDENTITY_SECRET` | HMAC key for the reporter cookie token hash | — | **Yes** (≥32 chars) |
| `FINGERPRINT_SECRET` | HMAC key for keyed content fingerprints | — | **Yes** (≥32 chars) |
| `AUDIT_IP_SALT` | Salt for keyed IP hashes in audit/event logs | — | **Yes** (≥32 chars) |
| `AGENT_LLM_PROVIDER` | `none`, `openai`, `anthropic`, or `gemini` | `none` | No |
| `AGENT_LLM_MODEL` | Model name passed to the adapter | `""` | No |
| `AGENT_LLM_API_KEY` | Provider credential (empty when `none`) | `""` | No |
| `AGENT_LLM_BASE_URL` | OpenAI-compatible base URL override | `""` | No |
| `AGENT_LLM_TIMEOUT_MS` | LLM call timeout | `12000` | No |
| `AGENT_RULES_FIRST` | Keep deterministic rules authoritative even with an LLM configured | `true` | No |
| `AGENT_MAX_FINDINGS` | Cap on findings per agent call (1–20) | `8` | No |
| `MAX_EVIDENCE_BYTES` | Evidence upload size cap | `262144` (256 KiB) | No |
| `NODE_ENV` | `development`, `test`, or `production` | `development` | No |

Additional variables present in `.env.example` but **not** consumed by the code read: `NEXT_PUBLIC_APP_URL`, `ALLOWED_EVIDENCE_TYPES`, `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX`. Rate limiting currently uses hardcoded defaults in `src/lib/rate-limit.ts` (20/60 s, overridden to 5 for identity rotation and 60 for moderation actions) — setting those four variables has no effect yet.

With `AGENT_LLM_PROVIDER=none` the court runs entirely on deterministic rules; no external request is made and no report text leaves the process.

---

## Scripts

| Script | Command | Notes |
| --- | --- | --- |
| `npm run dev` | `next dev` | App Router dev server |
| `npm run build` | `next build` | Requires a generated Prisma client |
| `npm run start` | `next start` | Production server |
| `npm run lint` | `eslint .` | ESLint 10 flat config |
| `npm run typecheck` | `tsc --noEmit` | Strict TS, `noUncheckedIndexedAccess` |
| `npm test` | `vitest run` | Tests in `tests/**/*.test.ts`, Node environment |
| `npm run test:watch` | `vitest` | Watch mode |
| `npm run format` | `prettier --write .` | |
| `npm run db:generate` | `prisma generate` | Writes `src/generated/prisma` (gitignored) |
| `npm run db:migrate` | `prisma migrate dev` | Local development migrations |
| `npm run db:deploy` | `prisma migrate deploy` | Production migrations |
| `npm run db:push` | `prisma db push` | Schema sync without migration files — dev only |
| `npm run db:seed` | `tsx prisma/seed.ts` | Idempotent: 9 tags + 12 support resources |
| `npm run db:studio` | `prisma studio` | Local database browser |
| `npm run auth:generate` | `auth generate` | Better Auth generation helper |

---

## Architecture at a glance

```
Browser
  │  HttpOnly pg_reporter cookie  +  Better Auth session cookie
  ▼
Next.js 16 App Router
  ├── Server Components (read; resolveReporter is read-only)
  ├── Server Actions / Route Handlers (write; cookie mutation happens here)
  └── Agent court adapter (rules-first; optional LLM, redacted payload only)
        │
        ▼
Core libs (src/lib): identity · crypto · dedup · taxonomy · constants · env · auth
        │
        ▼
Prisma 7 client (@prisma/adapter-pg + pg)  ──▶  PostgreSQL
```

- **Core libs** own all privacy-sensitive behaviour: pseudonymous identity, keyed HMACs, normalisation/Jaccard similarity, taxonomy, and the status/severity/role token tables.
- **Data model** is append-only where it matters: `IncidentEvent`, `IncidentRevision`, `ReviewDecision`, `AuditLog`. Agent output is stored beside the incident (`AgentRun` → `AgentVerdict` → `AgentFinding`) and never auto-applies.
- **Services** (`src/lib/services/*`) centralise actor resolution, incident writes, moderation, audit/analytics, and reference codes. Server Actions in `src/app/actions/*` are thin validation/rate-limit wrappers around them.
- **Authentication** is Better Auth (email/password, min 12 characters, 15-minute sessions). **Attribution** is a separate concern: `ReporterIdentity` can exist with or without a `User`.
- **Analytics** (`AnalyticsEvent`, `DailyStat`) are aggregate counters only — the schema comment forbids free text there. `enforceMinCell()` in `services/analytics.ts` applies a k-anonymity floor of `MIN_CELL_SIZE = 5` to staff breakdowns.

Full detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Identity and privacy model (summary)

- A reporter is a `ReporterIdentity`, not necessarily a `User`. Anonymous reporters get a random 32-byte token in an **HttpOnly, SameSite=Lax** cookie named `pg_reporter` (1-year lifetime, `Secure` in production).
- Only `HMAC-SHA256(IDENTITY_SECRET, token)` is stored (`tokenHash`). The raw token is never persisted in the database; it is echoed **once** to its owner after submission and again on the receipt only when the requesting browser/account owns the report. `alias` (`ANON-XXXXXX` / `USR-XXXXXX`) and `publicId` (UUID) are the human/API-safe handles.
- Signing up **claims** an existing anonymous identity so reports survive registration; linking sets `kind=AUTHENTICATED`, `userId`, and `consentForLinkage`.
- `rotateReporter()` retires the current pseudonym and issues a new one — the erasure/privacy-refresh path. It clears the old `tokenHash` but does **not** rewrite historical `Incident.reporterId` references.
- Concealment is a human decision with five states: `NONE → REQUESTED → GRANTED | DENIED`, plus `REVOKED`. `DENIED` and `REVOKED` are distinct: denied means a request was refused, revoked means a previously granted concealment was withdrawn.
- Correlation uses keyed `contentHash` (HMAC with `FINGERPRINT_SECRET`) plus in-process lexical similarity; IP values are salted HMACs (`AUDIT_IP_SALT`), not plain SHA-256.

Read the full contract: [docs/IDENTITY_AND_PRIVACY.md](docs/IDENTITY_AND_PRIVACY.md).

---

## Agent court (summary)

Six advisory roles: **Intake**, **Investigator**, **Critic**, **Researcher**, **Fixer**, **Judge**. Rules run first and deterministically; an optional LLM adapter may only operate on a **redacted payload**. Every run records `provider`, `model`, `inputHash`, six verdict slots (unique per role), findings with severity, and a `humanReview` status that starts at `PENDING`. The court persists an advisory `riskScore` and agent-sourced flags, but never changes status, moderation, or concealment. With no provider configured, or on LLM failure/timeout, it degrades to rules-only rather than failing the request. Triggered by `POST /api/agent-court/run` (moderator/admin only).

Full detail: [docs/AGENT_COURT.md](docs/AGENT_COURT.md), [ADR 0003](docs/adr/0003-rules-first-agent-court.md).

---

## Testing

```bash
npm run typecheck     # static guarantees (strict mode)
npm run lint          # style and correctness rules
npm test              # vitest run — tests/**/*.test.ts
npm run test:watch    # iterate
```

`vitest.config.ts` injects throwaway values for all four secrets plus `AGENT_LLM_PROVIDER=none`, so unit tests do not need a real `.env`. The existing suite lives in `tests/agent-court/` (`rules.test.ts`, `roles.test.ts`, `privacy.test.ts`, `llm.test.ts`, plus `fixtures.ts`) and covers deterministic findings, role scoring, the redaction boundary, and LLM degradation.

Still worth adding: token hashing and malformed-token rejection, claim-vs-create identity resolution, rotation/retirement, keyed fingerprint stability under trivial edits, concealment transitions (`DENIED` vs `REVOKED`), and rate-limit behaviour.

---

## Deployment notes

1. Run `npm ci && npm run db:generate && npm run build` in the build image. The generated client is gitignored, so generation cannot be skipped.
2. Apply schema with `npm run db:deploy` (never `db:migrate` in production).
3. Provide all required environment variables from the table above over HTTPS. The reporter cookie is only `Secure` when `NODE_ENV=production`.
4. `next.config.ts` sets `X-Content-Type-Options: nosniff`, a strict `Referrer-Policy`, `X-DNS-Prefetch-Control: off`, and a restrictive `Permissions-Policy`; `poweredByHeader` is disabled. HSTS and frame-ancestors policy are **not** configured in the repository — terminate TLS at a proxy that sets them.
5. The LLM provider is optional. If enabled, enforce egress restrictions so the adapter cannot reach arbitrary hosts, and keep `AGENT_RULES_FIRST=true`. Rate limiting is in-process only (`src/lib/rate-limit.ts`) — put a shared limiter at the proxy for multi-instance deployments.
6. Back up PostgreSQL on a schedule and encrypt the dumps — narratives are sensitive by design. See [RUNBOOK](docs/RUNBOOK.md).
7. Multi-process caveats (env cache, per-process Prisma pools, cookie writes from actions only) are in [ARCHITECTURE](docs/ARCHITECTURE.md).

---

## What changed from v1

| Area | v1 (Django, RAGNER) | v2 (this repository) |
| --- | --- | --- |
| Runtime | Python 3.10+, Django 5, Gunicorn, WhiteNoise, ReportLab, Docusaurus | Next.js 16 App Router, React 19, TypeScript 5.9, Tailwind 4, Vitest — Node 22+, no Python |
| Database access | Django ORM + `psycopg2-binary` / `dj-database-url` | Prisma 7 with `@prisma/adapter-pg` and `pg` driver adapter |
| Auth | Django sessions, Argon2 passwords, 15-min inactivity middleware | Better Auth email/password (min 12 chars), 15-min DB sessions, role field on `User` |
| Reporter identity | Account-bound; "anonymous" reports had **no stable identifier** | `ReporterIdentity` pseudonym: HttpOnly cookie → keyed HMAC `tokenHash`, `alias`, `publicId`, optional account claim, rotation |
| IP handling | Plain SHA-256 of IP in audit log | Keyed HMAC with `AUDIT_IP_SALT` (salted, server-only) |
| Correlation | Not modelled | Keyed `contentHash` + normalised Jaccard similarity, `IncidentDuplicate`, 45-day window / 0.78 threshold |
| Reference codes | `PRG-XXXXXXXX` (32-bit) | `PG-` + 12 hex characters (48-bit), cases `CASE-` + 12 hex |
| Concealment | `DRAFT → SUBMITTED → PENDING → GRANTED / DENIED`, admin revoke; sticky decisions | `ConcealmentStatus` `NONE / REQUESTED / GRANTED / DENIED / REVOKED`, recorded as append-only `ReviewDecision` rows |
| State history | Mostly mutable rows + `AuditLog` | `IncidentEvent`, `IncidentRevision`, `ReviewDecision`, `AuditLog` — append-only |
| Triage / workflow | Admin dashboard with 7 filters | `ModerationStatus`, `IncidentFlag`, `IncidentCase`, assignment/SLA, tags, notes (redactable) |
| Intelligence | Dashboard aggregates | Six-role agent court: advisory verdicts, rules-first, redacted LLM payload, mandatory human review |
| Analytics | Dashboard queries | `AnalyticsEvent` (counters only, no free text) + `DailyStat` rolled-ups |
| Design system | Custom CSS, dark/light toggle, system fonts | Dark Tech: #000 canvas, square white CTAs, pill status chips, self-hosted Inter Display / Geist Mono woff2, closed accent palette (#52a8ff / #62c073), Tailwind 4 `@theme` |
| Evidence | UploadThing, 100 KB (5 MB in later thesis notes) | `evidenceKey`/name/mime/size metadata, `MAX_EVIDENCE_BYTES` default 256 KiB |
| Support resources | 27 curated Nigerian organisations | `Resource` model; seed currently contains 12 (import the remainder before launch) |
| Analytics privacy | Dashboard queries over live rows | `AnalyticsEvent` counters + k-anonymity guard (`MIN_CELL_SIZE=5`) on staff breakdowns |

See [docs/MIGRATION_FROM_V1.md](docs/MIGRATION_FROM_V1.md) for the model-by-model mapping and the data that **cannot** be migrated.

---

## Documentation index

- [Architecture](docs/ARCHITECTURE.md) — layers, request lifecycle, data ownership, trust boundaries, caching, multi-process caveats
- [Identity and privacy](docs/IDENTITY_AND_PRIVACY.md) — pseudonyms, keyed fingerprints, k-anonymity, concealment state machine, redaction
- [Agent court](docs/AGENT_COURT.md) — the six roles, rules-first design, LLM boundary, adding a rule
- [Design system](docs/DESIGN_SYSTEM.md) — Dark Tech palette, typography, square/pill shape language, components, accessibility
- [API](docs/API.md) — route handlers and server actions with authz expectations
- [Migration from v1](docs/MIGRATION_FROM_V1.md) — Django → Prisma mapping and migration limits
- [Runbook](docs/RUNBOOK.md) — local dev, migrations, secret rotation, incident response, privacy requests, backups
- [Architecture decision records](docs/adr/) — 0001 no Python, 0002 pseudonymous identity, 0003 rules-first court, 0004 Prisma 7 stable
- [Contributing](CONTRIBUTING.md) — ground rules, local setup, pre-PR checks
- [License](LICENSE) — MIT
