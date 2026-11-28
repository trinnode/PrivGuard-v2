# ADR 0002 — Pseudonymous reporter identity, separate from accounts

- **Status:** Accepted
- **Date:** 2026-11-28

## Context

v1 tied reports to Django accounts, while its "anonymous" mode produced reports with **no stable identifier at all**. That made two things impossible at once: letting a reporter track or update their own report, and correlating repeat incidents without collecting identity. v2 needs both, plus an erasure/privacy-refresh path and the ability to preserve reports when a reporter later signs up.

## Decision

Introduce `ReporterIdentity` as the attribution unit, independent of `User`:

- Anonymous reporters receive a random 32-byte token in an HttpOnly `pg_reporter` cookie (SameSite=Lax, Secure in production, 1-year lifetime).
- Only `HMAC-SHA256(IDENTITY_SECRET, token)` is persisted (`tokenHash`); the raw token is never stored.
- Stable handles are `alias` (`ANON-XXXXXX` / `USR-XXXXXX`) and `publicId` (UUID).
- `resolveReporter()` is read-only for Server Components; `ensureReporter()` is the only identity-minting path and runs in actions/route handlers.
- A sign-up **claims** a matching unretired anonymous identity so historical reports survive registration.
- `rotateReporter()` retires the old identity, clears its `tokenHash`, and issues a fresh pseudonym.

Correlation uses keyed `contentHash` (HMAC with `FINGERPRINT_SECRET`) rather than narrative hashes or IPs; IP values in logs are HMACs with `AUDIT_IP_SALT`.

## Alternatives considered

1. **Require accounts for everyone.** Rejected: deters the most vulnerable reporters and contradicts the product's privacy-by-design premise.
2. **Keep v1-style anonymous reports with no identifier.** Rejected: no tracking, no updates, no duplicate/repeat-signal detection, no way to honour an access request.
3. **Hash the narrative or IP as an anonymous key.** Rejected: a plain hash is brute-forceable over a small input space and becomes a permanent cross-report identifier — precisely the failure mode v2 avoids.
4. **Derive the pseudonym from the account email.** Rejected: reversible by anyone who knows the email and would link all reports to a real identity.

## Consequences

- Reporters have a durable but non-identifying handle; staff see aliases, not names, unless an account was explicitly linked.
- Losing or rotating `IDENTITY_SECRET` invalidates every anonymous cookie and breaks correlation from the browser — see [RUNBOOK § Secret rotation](../RUNBOOK.md#3-secret-rotation).
- Rotation does not rewrite historical `Incident.reporterId`; full erasure requires a separate incident-deletion workflow.
- Migrated v1 anonymous reports must have `reporterId = null` — no identifier exists to attach. See [MIGRATION_FROM_V1.md](../MIGRATION_FROM_V1.md#41-anonymous-reports-had-no-identifier).
- Concurrency on first visit can create two identities for one browser; a single-flight safeguard is planned.
- The `tokenHash` unique index prevents duplicate token rows but does not make identity resolution transactional.
