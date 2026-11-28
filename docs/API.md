# API inventory and authorization expectations

Inventory of the route handlers, pages, and Server Actions currently on disk. Authorization expectations are taken from the code (`requireStaff`, `assertReporterOwnership`, `checkRateLimit`) and noted as gaps where the check does not yet exist.

## 1. Route handlers

| Method | Path | File | Behaviour | Authz |
| --- | --- | --- | --- | --- |
| `GET`, `POST` | `/api/auth/[...all]` | `src/app/api/auth/[...all]/route.ts` | `toNextJsHandler(auth)`. Better Auth handles sign-up, sign-in, sign-out, session, etc. | Public by design; Better Auth validates. Trusted origins: `BETTER_AUTH_URL` and `http://localhost:3000`. Password min 12 chars, `autoSignIn`, no email verification required. |
| `GET` | `/api/incidents` | `src/app/api/incidents/route.ts` | Incident summaries scoped to the reporter | Session or reporter cookie; ownership by pseudonymous identity or account id |
| `GET` | `/api/incidents/[reference]` | `src/app/api/incidents/[reference]/route.ts` | Single incident (async `params`) | Owner or staff |
| `POST` | `/api/identity/rotate` | `src/app/api/identity/rotate/route.ts` | Rotates the pseudonymous reporter cookie | Current reporter identity |
| `GET` | `/api/exports?reference=…&format=csv\|json` | `src/app/api/exports/route.ts` | Redacted CSV/JSON download with `INCIDENT_EXPORTED` audit | Owner or staff; redaction enforced from the active concealment decision |
| `GET` | `/api/health` | `src/app/api/health/route.ts` | Database liveness probe (`ok` / `degraded`) | Public, no data returned |

## 2. Pages

| Path | File | Purpose | Access |
| --- | --- | --- | --- |
| `/` | `src/app/page.tsx` | Marketing landing page | Public |
| `/about` | `src/app/about/page.tsx` | Product/method context | Public |
| `/report` | `src/app/report/page.tsx` | Report wizard with several steps | Public (identity created on submit) |
| `/track` | `src/app/track/page.tsx` | Explains reference codes and the private reporter token; hosts `TrackLookup` | Public information. A code alone is not proof of ownership |
| `/receipt/[reference]` | `src/app/receipt/[reference]/page.tsx` | Receipt after submission | Caller must know the reference; verify ownership before showing narrative |
| `/sign-in`, `/sign-up` | `src/app/(auth)/*.tsx` | Better Auth forms | Public |
| `/dashboard` | `src/app/(app)/dashboard/page.tsx` | Dashboard scoped to the reporter (no narrative returned) | `requireViewer()` in `src/components/app/access.ts` |
| `/incidents` | `src/app/(app)/incidents/page.tsx` | Reporter/staff incident list with filters and pagination | `requireViewer()` + `scopeFor(viewer)` |

`src/app/error.tsx` is the global error boundary; `src/app/not-found.tsx` is the 404 page. The staff surface is implemented at `/admin`, `/admin/queue`, `/admin/incidents/[reference]` and `/admin/cases`; it is guarded by `requireStaff()`, which reads the role from the database.

## 3. Server Actions for reporters

File: `src/app/actions/incidents.ts`.

| Action | Input | Authz / flow | Side effects |
| --- | --- | --- | --- |
| `submitReport(prevState, formData)` | Zod `reportSubmissionSchema` | No sign in required. `currentActor()` resolves identity without writing; rate limit `report:submit` (20/60 s, keyed by user id or IP). `createIncident()` calls `ensureReporter()` (mints cookie if needed). | Transaction: `PG-XXXXXXXX` code, `Incident`, `Harm` rows, `IncidentDuplicate` candidates, revision #1 with redacted snapshot, `CREATED` (+ `CONCEALMENT_REQUESTED`) events, `INCIDENT_CREATED` audit, `REPORT_SUBMITTED` analytics. Revalidates `/` and `/dashboard`. |
| `updateReport(prevState, formData)` | `reference` + `reportUpdateSchema` | `getIncidentForReporter()` enforces ownership by `reporterId` **or** `accountOwnerId`; edit schema deliberately excludes moderation/status fields. | New `IncidentRevision`, `EDITED` event, `INCIDENT_UPDATED` audit. Revalidates `/dashboard` and `/incidents/<ref>`. |
| `deleteReport(formData)` | `reference` | Ownership check, then audited deletion | `INCIDENT_DELETED` audit, then cascade delete of incident children. |
| `requestConcealmentAction(formData)` | `reference` | Ownership check; conflicts if already `GRANTED` | Sets `REQUESTED`, appends `CONCEALMENT_REQUESTED` event + `CONCEALMENT_CHANGED` audit. Does **not** grant. |

File: `src/app/actions/identity.ts`.

| Action | Input | Authz / flow | Side effects |
| --- | --- | --- | --- |
| `rotatePseudonym()` | none | Rate limit `identity:rotate`, max 5/window | `rotateReporter()`: new `ANON` identity + cookie, old row retired with `tokenHash=null`. Raw token discarded. |
| `updatePrivacyPreferences(formData)` | `consentGranted`, `anonymizeRequested` | Only users who are signed in (`actor.userId` required) | Updates `User.consentGranted`, `consentDate`, `anonymizeRequested`, and syncs `anonymizeRequested` onto linked incidents. |

## 4. Server Actions for staff moderation

File: `src/app/actions/moderation.ts`. Every action calls `requireStaff(await currentActor())` (role `ADMIN` or `MODERATOR`) and a rate limit of 60 per window. They resolve the incident by `incidentId` or `reference` and delegate to `src/lib/services/moderation.ts`, which writes `ReviewDecision` / `IncidentEvent` / `AuditLog` rows. Those records only grow, and are never rewritten.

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

1. Identity is resolved on the server via `currentActor()` / `resolveReporter()` / `ensureReporter()`. A `reporterId`, `userId` or role supplied by the client is ignored.
2. Reads and writes scoped to a reporter use `assertReporterOwnership()`. Ownership is by pseudonymous identity **or** linked account id. Staff reads bypass that check deliberately via `getIncidentForAdmin()`.
3. Taxonomy values are validated with Zod sets built from `src/lib/taxonomy.ts`; narrative is 40 to 20,000 characters; 1 to 20 harms; severity 1 to 4.
4. Rate limiting is a **sliding window inside one process** (`src/lib/rate-limit.ts`, keys are SHA-256 of `user|ip|route`). Each process has its own window and a restart clears it. A deployment with several instances must replace it with a shared store.
5. `MIN_CELL_SIZE = 5` guards staff aggregate breakdowns (`enforceMinCell`), suppresses small cells, and reports only how much was hidden.
6. Staff decisions are made through the moderation actions in the review queue: concealment, status, triage, assignment, flags, notes and cases. Each writes an `IncidentEvent` and an `AuditLog` entry; decisions that must stay in force also write a `ReviewDecision`.
7. `GET /api/exports` produces redacted CSV or JSON and logs `INCIDENT_EXPORTED`. Concealment is resolved from the active decision before any text leaves the server.
8. Error bodies returned by actions use `errorMessage()`. They contain generic text for unknown errors, never a stack trace, token, or narrative.
