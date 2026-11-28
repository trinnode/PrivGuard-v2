# API inventory and authorization expectations

Inventory of the route handlers, pages, and Server Actions currently on disk. Authorization expectations are taken from the code (`requireStaff`, `assertReporterOwnership`, `checkRateLimit`) and noted as gaps where the check does not yet exist.

## 1. Route handlers

| Method | Path | File | Behaviour | Authz |
| --- | --- | --- | --- | --- |
| `GET`, `POST` | `/api/auth/[...all]` | `src/app/api/auth/[...all]/route.ts` | `toNextJsHandler(auth)` — Better Auth sign-up, sign-in, sign-out, session, etc. | Public by design; Better Auth validates. Trusted origins: `BETTER_AUTH_URL` and `http://localhost:3000`. Password min 12 chars, `autoSignIn`, no email verification required. |
| `POST` | `/api/agent-court/run` | `src/app/api/agent-court/run/route.ts` | Body `{ incidentId: string }`; calls `runAgentCourt({ incidentId, triggeredById })`, returns `CourtResult` (200) | **Requires a Better Auth session and a database-backed role of `ADMIN` or `MODERATOR`** — 401 without session, 403 for students. 400 on invalid body, 500 with redacted detail on failure. |
| `GET` | `/api/incidents` | `src/app/api/incidents/route.ts` | Reporter-scoped incident summaries | Session or reporter cookie; ownership by pseudonymous identity or account id |
| `GET` | `/api/incidents/[reference]` | `src/app/api/incidents/[reference]/route.ts` | Single incident (async `params`) | Owner or staff |
| `POST` | `/api/identity/rotate` | `src/app/api/identity/rotate/route.ts` | Rotates the pseudonymous reporter cookie | Current reporter identity |
| `GET` | `/api/exports?reference=…&format=csv\|json` | `src/app/api/exports/route.ts` | Redacted CSV/JSON download with `INCIDENT_EXPORTED` audit | Owner or staff; redaction enforced from the active concealment decision |
| `GET` | `/api/health` | `src/app/api/health/route.ts` | Database liveness probe (`ok` / `degraded`) | Public, no data returned |

## 2. Pages

| Path | File | Purpose | Access |
| --- | --- | --- | --- |
| `/` | `src/app/page.tsx` | Marketing landing page | Public |
| `/about` | `src/app/about/page.tsx` | Product/method context | Public |
| `/report` | `src/app/report/page.tsx` | Multi-step report wizard | Public (identity created on submit) |
| `/track` | `src/app/track/page.tsx` | Explains reference codes and the private reporter token; hosts `TrackLookup` | Public informational; code alone is not proof of ownership |
| `/receipt/[reference]` | `src/app/receipt/[reference]/page.tsx` | Post-submission receipt | Caller must know the reference; verify ownership before showing narrative |
| `/sign-in`, `/sign-up` | `src/app/(auth)/*.tsx` | Better Auth forms | Public |
| `/dashboard` | `src/app/(app)/dashboard/page.tsx` | Reporter-scoped dashboard (no narrative returned) | `requireViewer()` in `src/components/app/access.ts` |
| `/incidents` | `src/app/(app)/incidents/page.tsx` | Reporter/staff incident list with filters and pagination | `requireViewer()` + `scopeFor(viewer)` |

`src/app/error.tsx` is the global error boundary; `src/app/not-found.tsx` is the 404 page. The staff surface is implemented at `/admin`, `/admin/queue`, `/admin/incidents/[reference]`, `/admin/court`, `/admin/court/[runId]` and `/admin/cases`; it is guarded by `requireStaff()`, which reads the role from the database.

## 3. Server Actions — reporter

File: `src/app/actions/incidents.ts`.

| Action | Input | Authz / flow | Side effects |
| --- | --- | --- | --- |
| `submitReport(prevState, formData)` | Zod `reportSubmissionSchema` | No sign-in required. `currentActor()` resolves identity read-only; rate limit `report:submit` (20/60 s, keyed by user id or IP). `createIncident()` calls `ensureReporter()` (mints cookie if needed). | Transaction: `PG-XXXXXXXX` code, `Incident`, `Harm` rows, `IncidentDuplicate` candidates, revision #1 with redacted snapshot, `CREATED` (+ `CONCEALMENT_REQUESTED`) events, `INCIDENT_CREATED` audit, `REPORT_SUBMITTED` analytics. Revalidates `/` and `/dashboard`. |
| `updateReport(prevState, formData)` | `reference` + `reportUpdateSchema` | `getIncidentForReporter()` enforces ownership by `reporterId` **or** `accountOwnerId`; edit schema deliberately excludes moderation/status fields. | New `IncidentRevision`, `EDITED` event, `INCIDENT_UPDATED` audit. Revalidates `/dashboard` and `/incidents/<ref>`. |
| `deleteReport(formData)` | `reference` | Ownership check, then audited deletion | `INCIDENT_DELETED` audit, then cascade delete of incident children. |
| `requestConcealmentAction(formData)` | `reference` | Ownership check; conflicts if already `GRANTED` | Sets `REQUESTED`, appends `CONCEALMENT_REQUESTED` event + `CONCEALMENT_CHANGED` audit. Does **not** grant. |

File: `src/app/actions/identity.ts`.

| Action | Input | Authz / flow | Side effects |
| --- | --- | --- | --- |
| `rotatePseudonym()` | — | Rate limit `identity:rotate`, max 5/window | `rotateReporter()`: new `ANON` identity + cookie, old row retired with `tokenHash=null`. Raw token discarded. |
| `updatePrivacyPreferences(formData)` | `consentGranted`, `anonymizeRequested` | Signed-in users only (`actor.userId` required) | Updates `User.consentGranted`, `consentDate`, `anonymizeRequested`, and syncs `anonymizeRequested` onto linked incidents. |

## 4. Server Actions — staff moderation

File: `src/app/actions/moderation.ts`. Every action calls `requireStaff(await currentActor())` (role `ADMIN` or `MODERATOR`) and a rate limit of 60/window. They resolve the incident by `incidentId` or `reference` and delegate to `src/lib/services/moderation.ts`, which writes append-only `ReviewDecision` / `IncidentEvent` / `AuditLog` rows.

| Action | Effect |
| --- | --- |
| `grantConcealment`, `denyConcealment`, `revokeConcealment` | `setConcealment()` → status `GRANTED`/`DENIED`/`REVOKED`, matching `CONCEALMENT_GRANTED`/`DENIED`/`REVOKED` event, active `ReviewDecision(CONCEALMENT)` superseding previous, `CONCEALMENT_CHANGED` audit |
| `setIncidentStatus` | `STATUS_CHANGED` event, `ReviewDecision(STATUS)` |
| `assignIncident` | `assignedToId`/`assignedAt`, `ASSIGNED` event (INTERNAL), `ReviewDecision(ASSIGNMENT)` |
| `addModeratorNote` | Note is **redacted before writing** (`redactText`), `isRedacted` set, `NOTE_ADDED` event |
| `flagIncident` | `IncidentFlag(source="manual")`, `FLAGGED` event, `ReviewDecision(MODERATION)` |
| `resolveIncidentFlag` | Status `RESOLVED`/`DISMISSED`, `handledById`, `resolvedAt` |
| `tagIncident` | Upserts `Tag` + `IncidentTag`; logs as `NOTE_ADDED` with a `tag_added` marker because `EventType` has no `TAG_ADDED` |
| `openCase` | Creates `CASE-XXXXXXXX` case, links incidents as `MEMBER`, `MERGED` events, `ReviewDecision(MERGE)` |
| `attachIncidentToCase` | `IncidentCaseLink` with relation `MEMBER`/`DUPLICATE_OF`/`RELATED_TO`, `MERGED` event |

## 5. Universal rules and gaps

1. Identity is resolved server-side via `currentActor()` / `resolveReporter()` / `ensureReporter()`; client-supplied `reporterId`, `userId`, or role is ignored.
2. Reporter-scoped reads/writes use `assertReporterOwnership()` — ownership by pseudonymous identity **or** linked account id. Staff reads bypass that check deliberately via `getIncidentForAdmin()`.
3. Taxonomy values are validated with Zod sets built from `src/lib/taxonomy.ts`; narrative is 40–20,000 characters; 1–20 harms; severity 1–4.
4. Rate limiting is an **in-process sliding window** (`src/lib/rate-limit.ts`, keys are SHA-256 of `user|ip|route`). It is per-process and resets on restart — a multi-instance deployment must replace it with a shared store.
5. `MIN_CELL_SIZE = 5` guards staff aggregate breakdowns (`enforceMinCell`), suppresses small cells, and reports only how much was hidden.
6. Human review is recorded through the `addNote` form action when it receives `runId` + `humanReview`: it moves `AgentRun.humanReview` to `APPROVED`/`REJECTED`/`OVERRIDDEN`, sets reviewer fields, and writes an `AGENT_VERDICT_OVERRIDE` audit entry. The agent court itself can never make that transition.
7. `GET /api/exports` produces redacted CSV or JSON and logs `INCIDENT_EXPORTED`. Concealment is resolved from the active decision before any text leaves the server.
8. Error bodies returned by actions use `errorMessage()` — generic text for unknown errors, never a stack trace, token, or narrative.
