# ADR 0002. Pseudonymous reporter identity, separate from accounts

- **Status:** Accepted
- **Date:** 2026-11-28

## Context

v1 tied reports to Django accounts, while its "anonymous" mode produced reports with **no stable identifier at all**. That made two things impossible at once: letting a reporter track or update their own report, and correlating repeat incidents without collecting identity. v2 needs both, plus a path for erasure and privacy refresh, and the ability to preserve reports when a reporter later signs up.

## Decision

Introduce `ReporterIdentity` as the attribution unit, independent of `User`:

- Anonymous reporters receive a random token of 32 bytes in an HttpOnly `pg_reporter` cookie (SameSite=Lax, Secure in production, lifetime of one year).
- Only `HMAC-SHA256(IDENTITY_SECRET, token)` is persisted (`tokenHash`); the raw token is never stored.
- Stable handles are `alias` (`ANON-XXXXXX` / `USR-XXXXXX`) and `publicId` (UUID).
- `resolveReporter()` cannot write and is for Server Components. `ensureReporter()` is the only path that creates an identity and runs in actions and route handlers.
- Signing up **claims** a matching unretired anonymous identity so historical reports survive registration.
- `rotateReporter()` retires the old identity, clears its `tokenHash`, and issues a fresh pseudonym.

Correlation uses keyed `contentHash` (HMAC with `FINGERPRINT_SECRET`) rather than narrative hashes or IPs; IP values in logs are HMACs with `AUDIT_IP_SALT`.

## Alternatives considered

1. **Require accounts for everyone.** Rejected: deters the most vulnerable reporters and contradicts the premise that privacy comes first.
2. **Keep anonymous reports with no identifier, as in v1.** Rejected: no tracking, no updates, no detection of duplicates or repeat signals, no way to honour an access request.
3. **Hash the narrative or IP as an anonymous key.** Rejected: a plain hash can be brute forced over a small input space and becomes a permanent identifier across reports. That is precisely the failure mode v2 avoids.
4. **Derive the pseudonym from the account email.** Rejected: reversible by anyone who knows the email and would link all reports to a real identity.

## Consequences

- Reporters have a durable handle that identifies no one. Staff see aliases, not names, unless an account was explicitly linked.
- Losing or rotating `IDENTITY_SECRET` invalidates every anonymous cookie and breaks correlation from the browser. See [RUNBOOK § Secret rotation](../RUNBOOK.md#3-secret-rotation).
- Rotation does not rewrite historical `Incident.reporterId`; full erasure requires a separate workflow for deleting incidents.
- Migrated v1 anonymous reports must have `reporterId = null`. No identifier exists to attach. See [MIGRATION_FROM_V1.md](../MIGRATION_FROM_V1.md#41-anonymous-reports-had-no-identifier).
- Two first visits at the same time can create two identities for one browser. A safeguard for concurrent visits is planned.
- The `tokenHash` unique index prevents duplicate token rows but does not make identity resolution transactional.
