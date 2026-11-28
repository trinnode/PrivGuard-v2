# Migration from v1 (Django → Prisma v2)

> v1 is the Django application documented in `RAGNER/README.md` and `RAGNER/updated.md` (case-study institution: Federal University of Technology, Minna; reference prefix `PRG-`). v2 is this Next.js/Prisma codebase. This document is a migration plan; no migration script is present in the files read.

## 1. Model mapping

| v1 (Django) | v2 (Prisma) | Mapping notes |
| --- | --- | --- |
| `accounts.User` | `User` + `ReporterIdentity` + `Account` | Copy `email`, `name`, `institution`, `role`, `consentGranted`, `consentDate`, `anonymizeRequested`. Every migrated user needs a `ReporterIdentity` with `kind=AUTHENTICATED`, `userId`, `consentForLinkage=true`, and a unique `alias` (`USR-XXXXXX`). V1 roles map to `STUDENT / RESEARCHER / MODERATOR / ADMIN`. |
| Django `User.password` (Argon2/PBKDF2) | `Account.password` (Better Auth) | **Do not copy the hash.** Better Auth uses its own password hashing. Import users with a forced password reset / verified email flow; never claim the old hash is compatible. |
| `incidents.Incident` | `Incident` (+ `Harm`, `IncidentEvent`, `ReviewDecision`) | Map `platform_category → platformCategory`, `platform_name → platformName`, `date_of_occurrence → dateOfOccurrence`, `incident_classification → classification`, `narrative`, `actor_involvement → actorInvolvement`, `severity_rating → severityRating`. New required values: `referenceCode` (`PG-`), `contentHash` (recompute), `reporterId` (probably null — see §4), `status`, `moderationStatus=UNMODERATED`, `concealmentStatus`, `riskScore=0`, `fingerprintVersion=1`. |
| v1 concealment fields on `Incident` | `Incident.concealmentStatus` + `ReviewDecision(decisionType=CONCEALMENT)` | Append an active decision row for each granted/denied/revoked outcome so stickiness survives re-seeds. |
| v1 status workflow (`DRAFT/SUBMITTED/PENDING/...`) | `Incident.status` (`DRAFT/SUBMITTED/UNDER_REVIEW/RESOLVED/CLOSED`) + `ModerationStatus` | v1's ambiguity between incident status and concealment-review status is split: triage goes to `moderationStatus`, lifecycle to `status`. Append `IncidentEvent(STATUS_CHANGED)`. |
| `incidents.Harm` | `Harm` | `harmCategory`, `harmType`, `severityScore`, `duration`, `elaboration`. v1's per-harm `harm_severity_<x>` / `harm_duration_<x>` fields become rows. |
| `incidents.AuditLog` | `AuditLog` (+ `IncidentEvent`) | Map v1's ~10 event types onto `AuditEventType` (15 values). `ipHash` **cannot be carried over** — see §3. `before`/`after` Json can hold a conservative summary of the change; do not dump the narrative. |
| `resources.Resource` | `Resource` | `title`, `category`, `description`, `externalLink`, `contactPhone`, `relevanceTags`, `incidentTypes`, `harmCategories`, `isVisible=true`, `order`. The current `prisma/seed.ts` seeds only **12** resources (and 9 tags), so import the v1 **27 Nigerian organisations** before launch; keep incident-type and harm matching strings in the same vocabulary as `taxonomy.ts`. |
| v1 PDF export output | `GET /api/exports?reference=…&format=csv\|json` + `AuditLog(INCIDENT_EXPORTED)` | v2 has no ReportLab/PDF equivalent; downloads are redacted CSV or JSON generated on demand from the active concealment decision. |
| v1 saved student dataset (254 generated records) | `User` + `Incident` seed fixtures | Randomly generated demo data only — never import into a real deployment. |

### Models with no v1 equivalent

`Session`, `Account`, `Verification`, `ReporterIdentity`, `IncidentFlag`, `IncidentEvent`, `IncidentRevision`, `IncidentDuplicate`, `IncidentCase`, `IncidentCaseLink`, `Tag`, `IncidentTag`, `IncidentNote`, `AgentRun`, `AgentVerdict`, `AgentFinding`, `AnalyticsEvent`, `DailyStat`.

These start empty. Do not fabricate rows for them during migration: an invented `AgentRun` or `ReviewDecision` would be an audit falsehood.

## 2. Reference codes: `PRG-` → `PG-`

- v1: `PRG-XXXXXXXX` (ReportLab-generated).
- v2: `REFERENCE_PREFIX = "PG-"` in `src/lib/constants.ts`; `generateReferenceCode()` in `src/lib/services/reference.ts` produces `PG-` + 8 uppercase hex characters from 4 random bytes. `Incident.referenceCode` is unique; the create transaction retries up to 4 times on collision. Cases use `CASE-` + 8 uppercase hex via `generateCaseCode()`.

Migration requirements:

1. Generate a new `PG-` code per incident; keep the old `PRG-` code in an **offline crosswalk** (migration artefact, not an application table) so old PDFs and research records can still be traced.
2. Never silently overwrite the code in exported artefacts already in the field — the crosswalk is the only bridge.
3. Update any v1 documentation/links that mention `PRG-` when repointing to v2; the academic write-up may keep `PRG-` as the published identifier format.

## 3. What must be re-keyed

| Value | v1 | v2 | Can it be recomputed? |
| --- | --- | --- | --- |
| Reporter token / cookie | Django session only | `pg_reporter` token → `HMAC(IDENTITY_SECRET, token)` | **No.** v1 had no persistent reporter token. Every user/reporter gets a fresh pseudonym on first v2 visit. |
| Content fingerprint | None | `contentHash = HMAC(FINGERPRINT_SECRET, normalised(classification, platform, date, narrative))` | **Yes** — all inputs exist in the incident row. Set `fingerprintVersion=1` and recompute in one batch. |
| IP digest | Plain SHA-256 | `HMAC(AUDIT_IP_SALT, ip)` | **No** — raw IP was never stored in v1. Set `ipHash=null` on migrated rows; start keyed hashing from cutover onward. |
| Passwords | Argon2/PBKDF2 | Better Auth password on `Account` | **No** — force reset. |
| Evidence | UploadThing URL / `MEDIA_ROOT` file | `evidenceKey` + name/MIME/size | Partially — copy objects to the new store and re-validate against `MAX_EVIDENCE_BYTES` (v2 default 256 KiB; v1 also has a 100 KB figure in the README and 5 MB in the thesis notes, so resolve the policy before import). |
| Concealment decisions | Sticky flags on incident | Active/superseded `ReviewDecision` rows | Yes, at the state level — reconstruct each final state as one active decision with a rationale noting it was migrated. |

Generate four **new** secrets at cutover (`IDENTITY_SECRET`, `FINGERPRINT_SECRET`, `AUDIT_IP_SALT`, `BETTER_AUTH_SECRET`) with `openssl rand -hex 32`. Never reuse v1's Django secret key as any of them.

## 4. What cannot be migrated automatically

### 4.1 Anonymous reports had no identifier

v1 offered anonymous reporting, but those reports carried **no stable reporter identifier** — there is no v1 value that can become `ReporterIdentity.tokenHash`, `publicId`, or `alias`. Consequences:

- Migrated anonymous incidents must have `reporterId = null`.
- They cannot be claimed by a later sign-up, cannot be looked up through the v2 pseudonym, and cannot participate in `reporter_repeat` duplicate detection.
- The `PG-` reference code is their only handle. If the v1 system exposed a reference code to those reporters, preserve the crosswalk so they can still track their report.
- Do **not** invent a pseudonym by hashing the narrative, email, or IP into `tokenHash` — that would create exactly the stable, reversible-ish cross-report key v2 was designed to eliminate.

### 4.2 Other non-migratable items

- Raw IPs and their v1 SHA-256 digests (no raw value to re-salt).
- Password hashes (format mismatch).
- Any deleted or expired Django sessions — users must sign in again.
- Toast/draft state stored in v1 browser `localStorage` autosave — it never reached the server.
- PDF artefacts already generated: they are immutable snapshots with `PRG-` codes and v1 redaction state; leave them as historical documents.

## 5. Migration sequence

1. Freeze writes to v1; record a cutover timestamp.
2. Take a verified backup of the v1 PostgreSQL database.
3. Run `npm run db:deploy` on a fresh v2 database; never use `db:push` for production.
4. Import resources, users (with forced-reset flags), incidents, harms, and audit events in that order.
5. Recompute `contentHash` for all imported incidents with the new `FINGERPRINT_SECRET`.
6. Reconstruct concealment decisions and map statuses; append corresponding `IncidentEvent` rows with the cutover timestamp and a clear `reason` such as `"migrated-from-v1"`.
7. Create the offline `PRG- → PG-` crosswalk and store it securely (it links old identifiers to new reports).
8. Spot-check: no `reporterId` invented for anonymous reports, no raw narrative in `AuditLog.before/after`, no free text in `AnalyticsEvent`/`DailyStat`.
9. Reopen writes only in v2; point users to the new URL and explain the password reset and new tracking codes.

## 6. Taxonomy drift to communicate

- Severity numeric values are preserved (1–4), but labels changed: v1 `Minor / Moderate / Significant / Severe` → v2 `Mild / Moderate / Severe / Critical` (`SEVERITY_LEVELS`). A v1 `4 = Severe` is a v2 `4 = Critical` label; keep numbers stable and annotate the change in any longitudinal analysis.
- v1's 17 harm categories are retained in `HARM_CATEGORIES` (9 psychological, 7 tangible, 1 other); some labels are rewritten in plainer language (for example "Social Withdrawal" → "Withdrawing from people"). Map by **value**, not by display label.
- v1's 14 incident classifications and platform categories are retained as values in `taxonomy.ts`; use `labelFor()` for display rather than importing v1 strings.
