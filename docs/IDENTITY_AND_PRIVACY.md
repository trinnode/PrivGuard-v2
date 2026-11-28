# Identity and privacy

> Derived from `prisma/schema.prisma`, `src/lib/identity.ts`, `src/lib/crypto.ts`, `src/lib/dedup.ts`, `src/lib/export.ts`, `src/lib/services/*`, `src/lib/env.ts`, and `src/lib/auth.ts`. Items marked *(planned)* are not yet implemented.

## 1. The pseudonymous reporter

A reporter is a **`ReporterIdentity`** row. It is deliberately independent of `User`:

| Field | Source / meaning | Stored? |
| --- | --- | --- |
| `id` | cuid primary key | Yes |
| `publicId` | UUID (`@default(uuid())`), stable external handle | Yes |
| `alias` | Unique `ANON-XXXXXX` or `USR-XXXXXX` (`shortAlias`, 6 bytes over `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`) | Yes |
| `kind` | `ANONYMOUS` or `AUTHENTICATED` | Yes |
| `userId` | Optional, unique — set when an account is linked | Yes |
| `tokenHash` | `HMAC-SHA256(IDENTITY_SECRET, rawToken)`, hex; unique | Yes |
| `consentForLinkage` | Set true when an anonymous identity is claimed by an account | Yes |
| `createdAt`, `lastSeenAt`, `rotatedAt`, `retiredAt` | Lifecycle timestamps | Yes |
| **raw cookie token** | 32 random bytes, base64url (43 chars) in `pg_reporter` | **No — never persisted** |

### 1.1 The cookie

`identity.ts` defines `REPORTER_COOKIE = "pg_reporter"` with a 1-year `maxAge` (`60*60*24*365`):

- `httpOnly: true` — JavaScript cannot read it.
- `secure: isProduction` (`NODE_ENV === "production"`).
- `sameSite: "lax"`, `path: "/"`.

Only tokens matching `/^[A-Za-z0-9_-]{43,64}$/` are accepted. A malformed token is treated as **no identity**, not as an error that leaks information.

### 1.2 HMAC, not a plain hash

```ts
tokenFingerprint(rawToken) = hmac(IDENTITY_SECRET, rawToken)
hmac(secret, value) = createHmac("sha256", secret).update(value).digest("hex")
```

Because the key is server-side, a database leak does not let an attacker brute-force cookie tokens, and the token cannot be recovered from `tokenHash`. Comparison against a stored hash is via a Prisma unique lookup; `verifierEquals()` uses `timingSafeEqual` for any direct comparison.

### 1.3 Two resolution functions

| Function | Where it may run | Writes? | Behaviour |
| --- | --- | --- | --- |
| `resolveReporter()` | Server Components | **No** — explicitly documented as read-only | Session user first → linked identity by `userId`; otherwise cookie → `tokenHash`; ignores `retiredAt` rows; returns `{ identity, user, isAnonymous }` |
| `ensureReporter()` | Server Actions / Route Handlers only | **Yes** — creates identity and sets cookie | Mutating; called when a report is created or an identity must exist |

This split is a hard rule: App Router throws if a Server Component tries to set a cookie, and read-only rendering must not silently mint identities.

### 1.4 Claim (optional account link)

When `ensureReporter()` runs with an active Better Auth session:

1. If a `ReporterIdentity` is already linked to `userId`, update `lastSeenAt` and return it (`claimed: false`).
2. Else, if the `pg_reporter` cookie resolves to an unretired identity with no `userId`, **claim it**: set `userId`, `kind=AUTHENTICATED`, `consentForLinkage=true`. Historical anonymous reports survive sign-up under the same pseudonym (`claimed: true`).
3. Else create a fresh `USR-XXXXXX` identity with `consentForLinkage=true`.

This means "anonymous" and "authenticated" are states of one identity lineage, not two separate reporting systems.

### 1.5 Rotation (erasure / privacy refresh)

`rotateReporter()`:

1. resolves the current identity; if none exists, falls back to `ensureReporter()`;
2. generates a new token and creates a new `ANON-XXXXXX` identity with a fresh `tokenHash`;
3. retires the old row: `retiredAt = now`, `rotatedAt = now`, **`tokenHash = null`**;
4. writes the new token to the `pg_reporter` cookie.

**Important limit:** rotation invalidates the old cookie and stops future correlation, but it does **not** rewrite `Incident.reporterId` on historical rows. Those incidents remain linked to a retired identity row whose token hash has been cleared. Full erasure therefore needs both rotation and a separate incident-deletion workflow (see [RUNBOOK](RUNBOOK.md#5-privacy-request-handling)).

---

## 2. What is stored vs never stored

| Stored | Never stored |
| --- | --- |
| HMAC of reporter cookie (`tokenHash`) | Raw reporter cookie token |
| `alias`, `publicId`, `kind`, lifecycle timestamps | Real name attached to anonymous reports |
| Keyed content fingerprint (`contentHash`) | Raw narrative hash as a cross-report key |
| Keyed IP HMAC (`ipHash` in `IncidentEvent` / `AuditLog`) | Raw IP address, SHA-256-only IP digest |
| Aggregate counters (`AnalyticsEvent.payload`, `DailyStat`) | Free text in analytics (`schema.prisma` comment forbids it) |
| Evidence object metadata (`evidenceName`, `evidenceMime`, `evidenceSize`); `evidenceKey` is currently always `null` on creation | Evidence bytes in the database (no upload/object-store writer exists yet) |
| Redaction flags (`isRedacted`, concealment state) | Unredacted content inside LLM prompts |
| `PG-` + 12 uppercase hex characters (`generateReferenceCode`, 6 random bytes) | Reference codes sent by email/SMS — `/track` explicitly does not do this |

`hashIp(ip, salt)` is `hmac(AUDIT_IP_SALT, ip.trim())` — a keyed, salted digest. Contrast with v1's unsalted SHA-256. The salt is server-only and must be backed up.

---

## 3. Keyed content fingerprints

`dedup.ts` defines:

```
normalised = [
  normalizeText(classification),
  normalizeText(platformCategory),
  dateOfOccurrence,
  normalizeText(narrative),
].join("|")

contentHash = HMAC(FINGERPRINT_SECRET, normalised)
```

`normalizeText()` lowercases, applies NFKC normalisation, strips URLs, strips punctuation/symbols (`\p{P}\p{S}`), collapses whitespace, and trims. The intent is that trivial edits (capitalisation, punctuation, a changed link) still produce the same fingerprint.

`fingerprintVersion` on `Incident` exists so fingerprints can be re-keyed when `FINGERPRINT_SECRET` rotates without silently mixing hash generations.

### Duplicate detection

`findDuplicateCandidates()` (45-day window, 0.78 default threshold, 200 candidate cap, top 10 results) produces:

| Method | Score | Trigger |
| --- | --- | --- |
| `exact_hash` | `1.0` | Same `contentHash` |
| `similarity` | `0..1` | Jaccard over token sets (`words.length > 2`) ≥ threshold |
| `reporter_repeat` | `0.6` | Same pseudonymous `reporterId` and same classification |

The raw narrative is read inside this server-side routine only for lexical scoring — it is not written to a new column, not returned to the browser as part of a fingerprint, and not sent to the LLM.

---

## 4. k-anonymity for aggregate reporting

`src/lib/services/types.ts` defines `MIN_CELL_SIZE = 5`. `enforceMinCell()` in `src/lib/services/analytics.ts` drops any grouped cell whose count is below 5 and returns only `suppressedBuckets` and `suppressedCount` (how many cells and records were hidden) — never the values of suppressed cells. Every breakdown in `getAdminAnalytics()` (status, classification, platform, severity, daily trend, harm distribution, concealment queue) passes through it, and the result includes `minimumCellSize`.

`DailyStat` is keyed by `(date, classification, platform, harmCategory)` and stores only counters; `AnalyticsEvent.payload` is explicitly "aggregate counters only. Never store free text here."

Scope: the guard applies to **staff/site-wide aggregates**. `getReporterDashboard()` is reporter-scoped — every row already belongs to the caller — so it is not k-anonymised, but it still returns no narrative text. A cell with `concealedCount = 1` is exactly the kind of small cell the guard exists to suppress when exposed to staff.

---

## 5. Concealment state machine

`ConcealmentStatus` (`prisma/schema.prisma`) and `concealmentConfig` (`constants.ts`):

```
                    ┌──────────────────────────────────────────┐
                    │                                          │
                    ▼                                          │
  NONE ──request──▶ REQUESTED ──admin grant──▶ GRANTED          │
 (Identity        (Concealment  ──admin deny───▶ DENIED         │
  visible)         requested)                   │              │
                                                │ admin revoke │
                                                ▼              │
                                             REVOKED ──────────┘
```

| State | Label (UI) | Meaning | `concealmentActive()` result |
| --- | --- | --- | --- |
| `NONE` | Identity visible | No request made | `true` when the reporter set `anonymizeRequested`, otherwise `false` |
| `REQUESTED` | Concealment requested | Pending human decision | `true` only when the reporter also set `anonymizeRequested` — fail towards privacy while the explicit preference exists |
| `GRANTED` | Identity concealed | Human approved | `true` always |
| `DENIED` | Concealment denied | Human **refused** the request | `false`; decision recorded |
| `REVOKED` | Concealment revoked | Human **withdrew a prior grant** | `false`; identity visible again |

`concealmentActive()` in `src/lib/export.ts` is the single source of truth used by revision snapshots, note redaction, and export helpers. Staff decisions are written by `setConcealment()` in `services/moderation.ts`: status update, matching `EventType` with `visibility: BOTH`, a new active `ReviewDecision(CONCEALMENT)` superseding the previous one, and a `CONCEALMENT_CHANGED` audit entry.

### `DENIED` vs `REVOKED`

Both render with the `danger` tone and `shield-off` icon, but they are not interchangeable:

- **DENIED** means no concealment was ever in force. It answers a *request* that failed.
- **REVOKED** means concealment *was* granted and has been taken back — a change to an existing protection. It must be auditable as such (`EventType.CONCEALMENT_REVOKED`, `AuditLog.CONCEALMENT_CHANGED`), and any downstream export cache must be invalidated immediately.

Decisions are appended as `ReviewDecision(decisionType=CONCEALMENT)` rows with `isActive` and `supersededById`, preserving the v1 requirement that decisions are sticky across re-seeds. `EventType` includes `CONCEALMENT_REQUESTED`, `CONCEALMENT_GRANTED`, `CONCEALMENT_DENIED`, and `CONCEALMENT_REVOKED`.

In v1, users could not see their own concealment status until granted; that behaviour is carried into v2 as a UI policy *(planned)* — the state machine itself does not enforce visibility.

---

## 6. Redaction

- `redactText(text, context)` in `src/lib/export.ts` replaces known identity tokens with `REDACTION_MARKER = "[REDACTED]"` when concealment is active. Tokens are the reference code, reporter email, name, institution, and alias; the regex is case-insensitive and prefers the longest match.
- It is used when writing **revision snapshots** (including the first one), when a moderator adds a note (`addNote()` sets `isRedacted` when the body changed), and by `toExportRecord()` / `toCsv()` / `toJson()`.
- `IncidentNote.isRedacted` marks a note whose body was redacted before storage; notes and `IncidentEvent` both carry `visibility` (`INTERNAL`, `REPORTER_VISIBLE`, `BOTH`) so a reporter can be shown a safe subset of the event history.
- Redaction is derived from the incident's current concealment state at write/export time, not from a stale boolean copied at creation.
- The agent-court redactor (`buildAgentPayload`, `redactForLog`) strips identity-bearing fields before any LLM call or log write; findings' `evidence` holds only counts, booleans, and closed enum tokens.
- `error.tsx` and `not-found.tsx` deliberately avoid echoing report content; the 404 copy notes a report may have been removed "at the reporter's request".
