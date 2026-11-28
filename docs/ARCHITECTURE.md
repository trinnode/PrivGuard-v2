# Architecture

> Scope note: this document is based on the schema, `src/lib/*` (including `services/*`), `src/app/actions/*`, route handlers, and `next.config.ts` as present at build time. Remaining gaps are marked *(planned)*.

## 1. Layer diagram (text)

```
┌───────────────────────────────▼───────────────────────────────────────────┐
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
│  error.tsx / not-found.tsx                                               │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │
┌───────────────────────────────▼───────────────────────────────────────────┐
│ CORE LIBS (src/lib)                                                      │
│  env.ts Zod config · auth.ts Better Auth · prisma.ts singleton           │
│  identity.ts pseudonym · crypto.ts HMAC and Jaccard · dedup.ts           │
│  validation.ts Zod forms · export.ts redaction · rate-limit.ts in memory │
│  taxonomy and constants                                                   │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │
┌───────────────────────────────▼───────────────────────────────────────────┐
│ SERVICES (src/lib/services)                                              │
│  actor · incident · moderation · audit · analytics · reference           │
│  (explicit ActorContext, no rewrite)                                     │
└───────────────────────────────┬───────────────────────────────────────────┘
                                ▼
┌───────────────────────────────────────────────────────────────────────────┐
│ DATA: Prisma 7 client (@prisma/adapter-pg + pg) → PostgreSQL 17           │
│  identity: User / Session / Account / Verification / ReporterIdentity     │
│  domain:   Incident / Harm / IncidentFlag / IncidentEvent / Revision       │
│            ReviewDecision / IncidentDuplicate / IncidentCase(+Link)       │
│            Tag / IncidentTag / IncidentNote                                │
│  ops:      Resource / AuditLog / AnalyticsEvent / DailyStat               │
└───────────────────────────────────────────────────────────────────────────┘
```

### Layer responsibilities

| Layer | Owns | Must not do |
| --- | --- | --- |
| App Router pages | Reading and rendering; calling `resolveReporter()` via `requireViewer()` | Set cookies; write directly to Prisma outside actions |
| Actions / route handlers | Zod validation, rate limiting, revalidation; delegate to services | Trust an identity or role supplied by the client |
| Services | All state mutation with an explicit `ActorContext`; history that only grows | Derive the actor ad hoc; skip audit writes |
| Core libs | Cryptography, identity resolution, vocabulary, env, validation, redaction | Import React or Next UI primitives |
| Review queue actions | Staff decisions on concealment, triage, status, assignment, flags, notes and cases. Each change writes an event and an audit entry | Change state without a staff actor |
| Prisma/DB | Durable state, history that only grows | Store raw reporter tokens, raw IPs, or free text in analytics |

---

## 2. Request lifecycle

### 2.1 Anonymous report creation (actual `submitReport` → `createIncident`)

1. Browser submits the wizard form to the `submitReport` Server Action.
2. `currentActor()` resolves identity **without writing** and reads the forwarded IP; the action checks the `report:submit` rate limit (20/60 s).
3. `reportSubmissionSchema` (Zod, built from `taxonomy.ts`) validates all fields: narrative 40 to 20,000 chars, 1 to 20 harms, severity 1 to 4, ISO date, closed enum values.
4. `createIncident()` calls `ensureReporter()`:
   * reads the `pg_reporter` cookie via `next/headers`;
   * validates the token shape (`^[A-Za-z0-9_-]{43,64}$`);
   * computes `HMAC(IDENTITY_SECRET, token)` and looks up `ReporterIdentity.tokenHash`;
   * if no valid identity exists, creates an `ANON-XXXXXX` identity and **sets** the HttpOnly cookie on the action response.
5. `computeContentHash()` normalises classification, platform category, date, and narrative, then HMACs them with `FINGERPRINT_SECRET`.
6. `findDuplicateCandidates()` scans the last 45 days. It scores an exact hash match (1.0), Jaccard similarity (≥ 0.78) and a match on the same pseudonym with the same classification (0.6), then returns the top 10.
7. Inside a `$transaction` (retried up to 4 times on a collision with an existing unique code): allocate `PG-XXXXXXXX` (`generateReferenceCode`), insert `Incident` (`status=SUBMITTED`, `moderationStatus=UNMODERATED`, `concealmentStatus=REQUESTED` when requested), insert `Harm` rows, insert `IncidentDuplicate` candidates, write revision #1 with a **redacted** snapshot, append `CREATED` (+ `CONCEALMENT_REQUESTED`) events with keyed `ipHash`, write `INCIDENT_CREATED` audit and `REPORT_SUBMITTED` analytics.
8. The action revalidates `/` and `/dashboard`, and returns the `PG-` reference.
9. A staff member works the report from `/admin/queue`: concealment, triage, status, assignment, flags, notes and case links are recorded as `IncidentEvent`, `ReviewDecision` and `AuditLog` rows. Deduplication only proposes candidates; it never changes a report. Support resources are matched from the classification and harm categories.

### 2.2 Authenticated read

1. `resolveReporter()` is called from a Server Component. It **cannot write** and never writes cookies.
2. It first asks Better Auth for a session (`auth.api.getSession({ headers })`). If a `User` exists, it resolves the linked `ReporterIdentity` by `userId`.
3. Otherwise it falls back to the cookie token fingerprint, ignoring identities with `retiredAt` set.
4. The component receives `{ identity, user, isAnonymous }` and renders only data authorised for that identity/role.

### 2.3 Claim at sign up

`ensureReporter()` with an active session but no linked identity checks the cookie: if it resolves to an unlinked, unretired anonymous identity, that row is **claimed** (`userId` set, `kind=AUTHENTICATED`, `consentForLinkage=true`) so historical reports remain attributed to the same pseudonym. If no such row exists, a new `USR-XXXXXX` identity is created.

---

## 3. Data ownership

| Data | Owner | Notes |
| --- | --- | --- |
| Raw reporter cookie token | Browser only | Never written to the database; only its HMAC is stored |
| `ReporterIdentity.tokenHash` | Identity layer | Unique, keyed by `IDENTITY_SECRET`; nulled on rotation |
| `alias` / `publicId` | Identity layer | Safe display handles; not authentication secrets |
| Account credentials | Better Auth | Stored on `Account.password`; `User` holds profile + role + consent |
| Incident narrative / harms | Reporter, then moderators under policy | Stored in plaintext in `Incident.narrative`. It is the sensitive payload |
| `contentHash`, `fingerprintVersion` | Dedup layer | Keyed and not reversible. `fingerprintVersion` supports changing the key |
| Concealment decision | Only people make this decision | `ReviewDecision(decisionType=CONCEALMENT)` supersession chain |
| Flags and review decisions | The staff member who made them | Flags are review prompts; decisions stay in the append only history |
| `AuditLog` / `IncidentEvent` | System | Records only grow. `onDelete: SetNull` keeps history when actors are deleted |
| `AnalyticsEvent` / `DailyStat` | `services/analytics.ts` (live aggregates from incidents); `DailyStat` has no writer yet *(planned)* | Counters only; free text is forbidden by schema comment; `enforceMinCell()` enforces k=5 |
| `Resource` | Content administrators | `prisma/seed.ts` seeds 12 (v1 had 27); relevance strings use taxonomy values |

### Deletion semantics

Prisma relations are explicit: `Harm`, `IncidentFlag`, `IncidentEvent`, `IncidentRevision`, `ReviewDecision`, `IncidentTag`, `IncidentNote`, `IncidentDuplicate`, `IncidentCaseLink` cascade when their incident is deleted; `AuditLog`, `AnalyticsEvent`, `IncidentCase`, and owner/assignee references use `SetNull`. This preserves an audit trail with a nulled `incidentId` after erasure.

---

## 4. Trust boundaries

| # | Boundary | Crossing rule |
| --- | --- | --- |
| T1 | Browser → Next.js | Validate all fields with Zod against `taxonomy.ts`; cap evidence at `MAX_EVIDENCE_BYTES`; never trust client identity/role |
| T2 | Cookie → identity | Token must match the shape regex; lookup only via keyed HMAC; malformed token is treated as no identity |
| T3 | Anonymous → authenticated | Linking an anonymous identity requires a real Better Auth session; the claim is explicit in `ensureReporter()` |
| T4 | Review decisions → incident state | Only staff roles can change status, moderation, concealment, assignment and case membership. Each change writes an event, a decision where relevant and an audit entry |
| T5 | Reporter → other users | Concealment and redaction gate every export and every view by another user. `DENIED` and `REVOKED` are visible in logs, not to the reporter until granted |
| T6 | App → database | DB role with the fewest permissions; parameterised Prisma queries only; no raw SQL interpolation |
| T7 | Audit/analytics → storage | IP is an HMAC with a salt kept on the server. Analytics payloads hold counters, never narrative text |
| T8 | Proxy → app | TLS, HSTS, frame-ancestors, and rate limits are expected from the external proxy. They are not present in `next.config.ts` |

---

## 5. Caching and revalidation

- `next.config.ts` sets no cache policy; the only headers configured are `X-Content-Type-Options`, `Referrer-Policy`, `X-DNS-Prefetch-Control`, and `Permissions-Policy`.
- Pages that call `cookies()` or `headers()` (identity and authentication) are dynamic by nature in the App Router. **Do not cache HTML or JSON tied to a reporter where other users could share the cached copy.**
- Mutations call `revalidatePath()` on the surfaces they affect: actions revalidate `/`, `/dashboard`, `/incidents/<reference>`, and `/admin` (implemented). New actions must do the same.
- The theme bootstrap in `layout.tsx` reads `localStorage` synchronously before paint to avoid a flash of the wrong theme. This state stays in the browser and must never be sent to the server.
- Fonts are woff2 files hosted by us with `font-display: swap`; `satoshi-400` and `clash-display-600` are preloaded in `<head>`.
- If a reverse proxy caches static assets, use long immutable cache lifetimes for `/fonts/*` and hashed Next.js chunks only. Never do this for authenticated routes.

---

## 6. Caveats with multiple processes

1. **Env validation cache.** `getServerEnv()` memoises the parsed Zod result in a variable at module level. Each Node process (dev server, worker, test) has its own copy. Changing `.env` requires a full restart.
2. **Prisma client.** `prisma.ts` caches the client on `globalThis` outside production to survive dev hot reloads. In production each process creates its own `PrismaClient` and therefore its own `pg` connection pool. Size `DATABASE_URL`/pool settings for **processes × connections**, not just one.
3. **Only actions may write cookies.** `resolveReporter()` deliberately never calls `cookieStore.set`. In App Router, setting cookies from a Server Component throws. All identity creation and rotation must run in a Server Action or Route Handler.
4. **Concurrent identity creation.** Two simultaneous first requests from a browser with no token can each create a new `ReporterIdentity` and each set a cookie. Treat `ensureReporter()` as a concern for concurrent calls. The `tokenHash` unique constraint prevents duplicate token rows but not duplicate identities. *(planned: handle one request at a time or reconcile on the next write.)*
5. **Rate limiter inside one process.** `src/lib/rate-limit.ts` holds sliding windows in a `Map` at module level. Each process has its own budget and a restart clears all budgets. A deployment with several instances must use a shared store (Redis `INCR`+`PEXPIRE`, etc.). The `.env.example` `RATE_LIMIT_*` variables are currently ignored.
6. **Key rotation is not atomic across processes.** Rotating `IDENTITY_SECRET` invalidates every cookie fingerprint at once. Coordinate a verification window that accepts two secrets *(planned)* with a rolling deploy. See [RUNBOOK](RUNBOOK.md#3-secret-rotation).
7. **Generated client.** `src/generated/prisma` is gitignored. Every process/image that runs app code must execute `npm run db:generate` at build time.
