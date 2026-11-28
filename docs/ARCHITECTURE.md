# Architecture

> Scope note: this document is based on the schema, `src/lib/*` (including `services/*` and `agent-court/*`), `src/app/actions/*`, route handlers, and `next.config.ts` as present at build time. Remaining gaps are marked *(planned)*.

## 1. Layer diagram (text)

```
┌───────────────────────────────────────────────────────────────────────────┐
│ CLIENT                                                                   │
│  Browser: pg_reporter (HttpOnly cookie, 1y) + Better Auth session cookie  │
│  Theme key: localStorage["pg-theme"]  →  <html class="dark">             │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │ HTTPS
┌───────────────────────────────▼───────────────────────────────────────────┐
│ EDGE / PROXY (not in this repo)                                          │
│  TLS termination, HSTS, frame-ancestors, rate limiting, request size cap  │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │
┌───────────────────────────────▼───────────────────────────────────────────┐
│ NEXT.JS 16 APP ROUTER  (src/app)                                         │
│  layout.tsx        → fonts, metadata, theme bootstrap script             │
│  globals.css       → Tailwind 4 @theme + OKLCH token layers              │
│  pages/            → / , /about, /report, /track, /receipt/[reference],  │
│                       /dashboard, /incidents, /sign-in, /sign-up         │
│  actions/**        → incidents.ts, identity.ts, moderation.ts            │
│                       (mutations; only place cookies may be set)         │
│  api/auth/[...all] → Better Auth GET/POST handler                        │
│  api/agent-court/run → POST, staff-only agent run                        │
│  error.tsx / not-found.tsx                                               │
└──────────┬──────────────────────────────────┬─────────────────────────────┘
           │                                  │
┌──────────▼──────────────┐      ┌─────────────▼───────────────────────────┐
│ CORE LIBS (src/lib)     │      │ AGENT COURT (src/lib/agent-court/**)    │
│  env.ts      Zod config │      │  rules.ts      → deterministic findings │
│  auth.ts     Better Auth│      │  privacy.ts    → redacted payload only  │
│  prisma.ts   singleton  │      │  llm.ts        → provider-agnostic fetch│
│  identity.ts pseudonym  │      │  roles.ts      → six advisory verdicts  │
│  crypto.ts   HMAC/Jaccard│     │  orchestrator.ts → runs + audit         │
│  dedup.ts    fingerprints│     └─────────────┬───────────────────────────┘
│  validation.ts Zod forms│                   │
│  export.ts   redaction  │                   │
│  rate-limit.ts in-mem   │                   │
│  taxonomy/constants     │                   │
└──────────┬──────────────┘                   │
           │                                  │
┌──────────▼──────────────────────────┐       │
│ SERVICES (src/lib/services)         │       │
│  actor · incident · moderation      │       │
│  audit · analytics · reference      │       │
│  (explicit ActorContext, append-only)│      │
└──────────┬──────────────────────────┘       │
           └──────────────────┬───────────────┘
                              ▼
┌───────────────────────────────────────────────────────────────────────────┐
│ DATA: Prisma 7 client (@prisma/adapter-pg + pg) → PostgreSQL 17           │
│  identity: User / Session / Account / Verification / ReporterIdentity     │
│  domain:   Incident / Harm / IncidentFlag / IncidentEvent / Revision       │
│            ReviewDecision / IncidentDuplicate / IncidentCase(+Link)       │
│            Tag / IncidentTag / IncidentNote                                │
│  court:    AgentRun / AgentVerdict / AgentFinding                         │
│  ops:      Resource / AuditLog / AnalyticsEvent / DailyStat               │
└───────────────────────────────────────────────────────────────────────────┘
```

### Layer responsibilities

| Layer | Owns | Must not do |
| --- | --- | --- |
| App Router pages | Reading and rendering; calling `resolveReporter()` via `requireViewer()` | Set cookies; write directly to Prisma outside actions |
| Actions / route handlers | Zod validation, rate limiting, revalidation; delegate to services | Trust client-supplied identity or role |
| Services | All state mutation with an explicit `ActorContext`; append-only history | Re-derive actor ad hoc; skip audit writes |
| Core libs | Cryptography, identity resolution, vocabulary, env, validation, redaction | Import React or Next UI primitives |
| Agent court | Deterministic findings + optional redacted LLM augmentation | Change status/moderation/concealment or `humanReview` (a separate staff action does the latter) |
| Prisma/DB | Durable state, append-only history | Store raw reporter tokens, raw IPs, or free text in analytics |

---

## 2. Request lifecycle

### 2.1 Anonymous report creation (actual `submitReport` → `createIncident`)

1. Browser submits the wizard form to the `submitReport` Server Action.
2. `currentActor()` resolves identity **read-only** and reads the forwarded IP; the action checks the `report:submit` rate limit (20/60 s).
3. `reportSubmissionSchema` (Zod, built from `taxonomy.ts`) validates all fields: narrative 40–20,000 chars, 1–20 harms, severity 1–4, ISO date, closed enum values.
4. `createIncident()` calls `ensureReporter()`:
   - reads the `pg_reporter` cookie via `next/headers`;
   - validates the token shape (`^[A-Za-z0-9_-]{43,64}$`);
   - computes `HMAC(IDENTITY_SECRET, token)` and looks up `ReporterIdentity.tokenHash`;
   - if no valid identity exists, creates an `ANON-XXXXXX` identity and **sets** the HttpOnly cookie on the action response.
5. `computeContentHash()` normalises classification, platform category, date, and narrative, then HMACs them with `FINGERPRINT_SECRET`.
6. `findDuplicateCandidates()` scans the last 45 days, scores exact-hash (1.0), Jaccard similarity (≥ 0.78), and same-pseudonym/same-classification (0.6), returning the top 10.
7. Inside a `$transaction` (retried up to 4 times on a unique-code collision): allocate `PG-XXXXXXXX` (`generateReferenceCode`), insert `Incident` (`status=SUBMITTED`, `moderationStatus=UNMODERATED`, `concealmentStatus=REQUESTED` when requested), insert `Harm` rows, insert `IncidentDuplicate` candidates, write revision #1 with a **redacted** snapshot, append `CREATED` (+ `CONCEALMENT_REQUESTED`) events with keyed `ipHash`, write `INCIDENT_CREATED` audit and `REPORT_SUBMITTED` analytics.
8. The action revalidates `/` and `/dashboard`, and returns the `PG-` reference.
9. A moderator may later trigger `POST /api/agent-court/run`; advisory risk score/flags are written with `humanReview=PENDING`. The same moderator records the binding judgment in `/admin/court/[runId]`.

### 2.2 Authenticated read

1. `resolveReporter()` is called from a Server Component. It is **read-only** and never writes cookies.
2. It first asks Better Auth for a session (`auth.api.getSession({ headers })`). If a `User` exists, it resolves the linked `ReporterIdentity` by `userId`.
3. Otherwise it falls back to the cookie token fingerprint, ignoring identities with `retiredAt` set.
4. The component receives `{ identity, user, isAnonymous }` and renders only data authorised for that identity/role.

### 2.3 Sign-up claim

`ensureReporter()` with an active session but no linked identity checks the cookie: if it resolves to an unlinked, unretired anonymous identity, that row is **claimed** (`userId` set, `kind=AUTHENTICATED`, `consentForLinkage=true`) so historical reports remain attributed to the same pseudonym. If no such row exists, a new `USR-XXXXXX` identity is created.

---

## 3. Data ownership

| Data | Owner | Notes |
| --- | --- | --- |
| Raw reporter cookie token | Browser only | Never written to the database; only its HMAC is stored |
| `ReporterIdentity.tokenHash` | Identity layer | Unique, keyed by `IDENTITY_SECRET`; nulled on rotation |
| `alias` / `publicId` | Identity layer | Safe display handles; not authentication secrets |
| Account credentials | Better Auth | Stored on `Account.password`; `User` holds profile + role + consent |
| Incident narrative / harms | Reporter, then moderators under policy | Stored in plaintext in `Incident.narrative` — it is the sensitive payload |
| `contentHash`, `fingerprintVersion` | Dedup layer | Keyed, non-reversible; `fingerprintVersion` supports re-keying |
| Concealment decision | Human decision-makers only | `ReviewDecision(decisionType=CONCEALMENT)` supersession chain |
| Agent verdicts/findings | Agent court | Advisory; `humanReview` starts `PENDING` |
| `AuditLog` / `IncidentEvent` | System | Append-only; `onDelete: SetNull` keeps history when actors are deleted |
| `AnalyticsEvent` / `DailyStat` | `services/analytics.ts` (live aggregates from incidents); `DailyStat` has no writer yet *(planned)* | Counters only; free text is forbidden by schema comment; `enforceMinCell()` enforces k=5 |
| `Resource` | Content administrators | `prisma/seed.ts` seeds 12 (v1 had 27); relevance strings use taxonomy values |

### Deletion semantics

Prisma relations are explicit: `Harm`, `IncidentFlag`, `IncidentEvent`, `IncidentRevision`, `ReviewDecision`, `IncidentTag`, `IncidentNote`, `IncidentDuplicate`, `IncidentCaseLink` cascade when their incident is deleted; `AuditLog`, `AnalyticsEvent`, `AgentRun`, `IncidentCase`, and owner/assignee references use `SetNull`. This preserves an audit trail with a nulled `incidentId` after erasure.

---

## 4. Trust boundaries

| # | Boundary | Crossing rule |
| --- | --- | --- |
| T1 | Browser → Next.js | Validate all fields with Zod against `taxonomy.ts`; cap evidence at `MAX_EVIDENCE_BYTES`; never trust client identity/role |
| T2 | Cookie → identity | Token must match the shape regex; lookup only via keyed HMAC; malformed token is treated as no identity |
| T3 | Anonymous → authenticated | Linking an anonymous identity requires a real Better Auth session; the claim is explicit in `ensureReporter()` |
| T4 | Server → LLM provider | **Only a redacted payload** may cross; provider is configurable and defaults to `none`; rules remain authoritative |
| T5 | Agent output → incident state | The court may write only an advisory `riskScore` and agent-sourced flags, plus events/audit; status, moderation and concealment are out of its reach. `humanReview` is changed only by a staff action, never by the court |
| T6 | Reporter → other users | Concealment/redaction gates every export and cross-user view; `DENIED`/`REVOKED` are visible in logs, not to the reporter until granted |
| T7 | App → database | Least-privileged DB role; parameterised Prisma queries only; no raw SQL interpolation |
| T8 | Audit/analytics → storage | IP is an HMAC with server-only salt; analytics payloads hold counters, never narrative text |
| T9 | Proxy → app | TLS, HSTS, frame-ancestors, and rate limits are expected from the external proxy — not present in `next.config.ts` |

---

## 5. Caching and revalidation

- `next.config.ts` sets no cache policy; the only headers configured are `X-Content-Type-Options`, `Referrer-Policy`, `X-DNS-Prefetch-Control`, and `Permissions-Policy`.
- Pages that call `cookies()` or `headers()` (identity/auth) are dynamic by nature in the App Router. **Do not add shared-cache caching to reporter-scoped HTML or JSON.**
- Mutations call `revalidatePath()` on the surfaces they affect: actions revalidate `/`, `/dashboard`, `/incidents/<reference>`, and `/admin` (implemented). New actions must do the same.
- The theme bootstrap in `layout.tsx` reads `localStorage` synchronously before paint to avoid a flash of the wrong theme; this is client-only state and must never be sent to the server.
- Fonts are self-hosted woff2 with `font-display: swap`; `satoshi-400` and `clash-display-600` are preloaded in `<head>`.
- If a reverse proxy caches static assets, use long immutable cache lifetimes for `/fonts/*` and hashed Next.js chunks only — never for authenticated routes.

---

## 6. Multi-process caveats

1. **Env validation cache.** `getServerEnv()` memoises the parsed Zod result in a module-level variable. Each Node process (dev server, worker, test) has its own copy; changing `.env` requires a full restart.
2. **Prisma client.** `prisma.ts` caches the client on `globalThis` outside production to survive dev hot reloads. In production each process creates its own `PrismaClient` and therefore its own `pg` connection pool. Size `DATABASE_URL`/pool settings for **processes × connections**, not just one.
3. **Cookie writes are action-only.** `resolveReporter()` deliberately never calls `cookieStore.set`. In App Router, setting cookies from a Server Component throws. All identity creation/rotation must run in a Server Action or Route Handler.
4. **Concurrent identity creation.** Two simultaneous first requests from a tokenless browser can each create a new `ReporterIdentity` and each set a cookie. Treat `ensureReporter()` as a single-flight concern; the `tokenHash` unique constraint prevents duplicate token rows but not duplicate identities. *(planned: serialize per-request or reconcile on next write.)*
5. **In-process rate limiter.** `src/lib/rate-limit.ts` holds sliding windows in a module-level `Map`; each process has its own budget and a restart clears all budgets. A multi-instance deployment must swap in a shared store (Redis `INCR`+`PEXPIRE`, etc.). The `.env.example` `RATE_LIMIT_*` variables are currently ignored.
6. **Agent runs across workers.** Run state lives in Postgres (`AgentRun.status`, `humanReview`, findings), not an in-memory registry. Never infer run status from module globals. The LLM adapter uses `fetch` with `AbortSignal.timeout`, so it does not require a cross-process queue.
7. **Key rotation is not atomic across processes.** Rotating `IDENTITY_SECRET` invalidates every cookie fingerprint at once. Coordinate with a dual-secret verification window *(planned)* and a rolling deploy; see [RUNBOOK](RUNBOOK.md#3-secret-rotation).
8. **Generated client.** `src/generated/prisma` is gitignored. Every process/image that runs app code must execute `npm run db:generate` at build time.
