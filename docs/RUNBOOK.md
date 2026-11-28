# Runbook

Operational procedures for PrivGuard v2. Read [IDENTITY_AND_PRIVACY.md](IDENTITY_AND_PRIVACY.md) before touching any secret or any report row.

## 1. Local development

```bash
docker compose up -d                 # PostgreSQL 17, port 5432, volume privguard_pgdata
cp .env.example .env                 # fill in four distinct secrets (>=32 chars each)
npm install
npm run db:generate
npm run db:migrate
npm run db:seed                      # idempotent: 9 tags + 12 support resources
npm run dev                          # http://localhost:3000
npx tsx scripts/promote-admin.ts <email>   # optional: grant ADMIN to a signed-up user
```

- Node **22+** required (`package.json` engines). No Python.
- The compose file starts **only** PostgreSQL. The Next.js app runs on the host.
- The seed script uses `upsert`, so it is safe to rerun. It seeds 12 support resources; the v1 library had 27.
- `npm run db:studio` opens Prisma Studio against `DATABASE_URL`.
- `npm run typecheck && npm run lint && npm test` before opening a PR — the suite currently covers the agent court (`tests/agent-court/*`).
- `getServerEnv()` caches validated env per process — restart `next dev` after any `.env` edit.
- Rate limits are in-process (`src/lib/rate-limit.ts`); a restart clears all budgets. The `.env.example` `RATE_LIMIT_*` values are not read by the code.

Reset a local database (destructive):

```bash
docker compose down -v               # removes privguard_pgdata
docker compose up -d
npm run db:migrate
npm run db:seed
```

## 2. Migrations

| Environment | Command | Notes |
| --- | --- | --- |
| Local | `npm run db:migrate` | `prisma migrate dev` — creates migration files |
| CI / production | `npm run db:deploy` | `prisma migrate deploy` — applies committed migrations only |
| Throwaway prototype | `npm run db:push` | No migration history; never in production |
| Schema change | edit `prisma/schema.prisma`, then `npm run db:migrate && npm run db:generate` | Commit both the migration and regenerated client reference |

Rules:

- The generated client lives in `src/generated/prisma` and is **gitignored** — every build must run `db:generate`.
- Never edit a migration that has been applied anywhere shared; add a new one.
- Destructive changes (dropping a column/table) need an explicit data plan: report narratives are the sensitive asset.
- After a migration that changes relations, re-check the `onDelete` behaviour in the schema: cascades apply to child rows of `Incident`, while `AuditLog`, `AnalyticsEvent`, `AgentRun`, and case/owner references use `SetNull`.

## 3. Secret rotation

Four secrets are defined in `src/lib/env.ts`: `IDENTITY_SECRET`, `FINGERPRINT_SECRET`, `AUDIT_IP_SALT`, `BETTER_AUTH_SECRET`. Generate replacements with `openssl rand -hex 32`. They are used as HMAC keys / auth signing secrets — **rotation has data consequences**, not just a restart.

| Secret | Rotating it causes | Procedure |
| --- | --- | --- |
| `IDENTITY_SECRET` | Every existing `pg_reporter` cookie fails `tokenFingerprint()` lookup. All anonymous reporters appear as brand-new identities; historical `Incident.reporterId` links can no longer be followed from the browser. | Back up the old value. Preferred: add a dual-secret verification window — try the new secret, then the old; re-issue the cookie with the new hash on the next `ensureReporter()` *(planned)*. Without that window, rotate only at a low-traffic maintenance point and tell reporters their tracking link may change. |
| `FINGERPRINT_SECRET` | Every stored `contentHash` becomes stale; exact-hash duplicate detection against historical incidents stops working until re-keyed. | Keep the old value and the old hashes. Batch-recompute `Incident.contentHash` from stored `classification`, `platformCategory`, `dateOfOccurrence`, and `narrative` using the new secret; bump `fingerprintVersion`. Similarity-based detection keeps working throughout because it does not depend on the key. |
| `AUDIT_IP_SALT` | Old `ipHash` values can no longer be re-derived or checked against a raw IP; new values use the new salt. | Low impact — IP hashes are not cross-report keys. Keep the old salt in the secure archive if historical audit verification is required. Record the rotation date in the change log. |
| `BETTER_AUTH_SECRET` | All Better Auth sessions are invalidated; every signed-in user is signed out. | Rotate during maintenance; users sign in again. No database re-key needed. |

General rules:

- Store backups of old secrets in the same encrypted secret manager, labelled with the rotation date and what they keyed. **Losing `IDENTITY_SECRET` makes all pseudonymous reporter cookies unrecoverable.**
- Never reuse one secret for two purposes. The four values must be distinct.
- Restart every process after rotation (`getServerEnv()` caches the parsed values).
- Audit the rotation itself with an `ADMIN_ACTION` / `AuditLog` entry where possible.

## 4. Incident response

Trigger: suspected data exposure, unauthorised access, rogue agent verdict, or a reporter safety escalation (`FlagType.DISTRESS`, `UNSAFE_DISCLOSURE`).

1. **Preserve evidence.** Export the relevant `AuditLog`, `IncidentEvent`, `IncidentFlag`, and `AgentRun` rows (they are append-only). Note the `correlationId` values. Do not delete rows during the initial response.
2. **Contain.** Rotate the affected secrets per §3 if a key may be exposed. Revoke staff sessions via `BETTER_AUTH_SECRET` rotation if an account is compromised; disable the relevant role in `User.role` if necessary.
3. **Protect reporters.** For an exposed report, confirm the active concealment decision and apply `redactText()`/`toExportRecord()` from `src/lib/export.ts` to any further output. If a concealment was wrongly `REVOKED`, use `revokeConcealment`/`grantConcealment` to append a new active `ReviewDecision(CONCEALMENT, GRANTED)` rather than mutating history.
4. **Freeze automation.** Set `AGENT_LLM_PROVIDER=none` (or keep `AGENT_RULES_FIRST=true`) while investigating an agent-related incident. Remember what the court *does* write: advisory `Incident.riskScore`, `IncidentFlag(source="agent")`, `IncidentEvent(AGENT_REVIEWED)`, and `AuditLog(AGENT_RUN)`. It does not change status, moderation, concealment, or `humanReview`.
5. **Assess scope.** Query by `incidentId`, `actorUserId`, `actorReporterId`, and time window. Remember that `AuditLog`/`AnalyticsEvent` survive incident deletion with a null `incidentId`.
6. **Notify.** Follow the institution's disclosure obligations (Nigeria Data Protection Act context) and document who was told when.
7. **Recover and review.** Restore service, then write a blameless timeline with owners and dates. Add a regression test for the failure mode.

## 5. Privacy request handling

### 5.1 Access / export

1. Resolve the requester: authenticated `User` → linked `ReporterIdentity`, or valid `pg_reporter` cookie → `tokenHash` identity.
2. Select incidents where `reporterId = identity.id`. Migrated anonymous incidents have `reporterId = null` and can only be located by `referenceCode`.
3. Include `Harm`, `IncidentNote` (respecting `visibility`), `IncidentEvent` (`REPORTER_VISIBLE`/`BOTH`), and the active `ReviewDecision` history.
4. Use `GET /api/exports?reference=<code>&format=csv|json` with an authenticated owner or staff session. The route applies concealment redaction and writes `INCIDENT_EXPORTED` automatically; `src/lib/export.ts` holds the pure redaction helpers.
5. If identity cannot be verified, do **not** disclose — a reference code alone is not proof of ownership. `/track` deliberately explains that the code is not the key.

### 5.2 Erasure / privacy refresh

Two distinct operations:

- **Pseudonym rotation** (`rotateReporter()`): creates a new `ANON-XXXXXX` identity and cookie, retires the old identity, and clears its `tokenHash`. Historical incidents still point at the retired row. Use when the reporter wants a fresh pseudonym but wants to keep reports on record.
- **Full erasure**: delete the reporter's incidents (cascading to `Harm`, flags, events, revisions, decisions, tags, notes, duplicates, case links), then rotate the pseudonym. `AuditLog` and `AnalyticsEvent` rows remain with nulled `incidentId` — that is intentional and must be explained in the response to the reporter. Anonymised `DailyStat` counters are kept.
- Record the request and the outcome; never put the narrative or raw IP in the request log.

### 5.3 Concealment changes

- Grant/deny/revoke only through a staff role; append a `ReviewDecision` and the matching `EventType` (`CONCEALMENT_GRANTED` / `DENIED` / `REVOKED`).
- Remember `DENIED` ≠ `REVOKED`: the latter removes an existing protection and requires cache invalidation for exports.
- Users historically could not see their own concealment status until granted — preserve that UI policy.

## 6. Backing up and restoring PostgreSQL

Backups are sensitive: they contain report narratives. Encrypt them at rest and restrict access.

```bash
# Logical backup (custom format, compressed-friendly)
docker compose exec -T postgres pg_dump -U privguard -Fc privguard > privguard_$(date +%F).dump

# Restore into an empty database
docker compose exec -T postgres pg_restore -U privguard -d privguard --clean --if-exists < privguard_2026-11-28.dump

# Quick sanity check
docker compose exec postgres psql -U privguard -d privguard -c '\dt'
```

Schedule daily backups with retention, and **test a restore monthly** into a throwaway database. Before any migration or secret rotation, take an additional manual backup. Include the offline `PRG- → PG-` crosswalk and the encrypted secret archive in the disaster-recovery inventory — the database dump alone is not sufficient to restore historical reference-code traceability.
