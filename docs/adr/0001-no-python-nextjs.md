# ADR 0001. No Python; rewrite in Next.js / TypeScript

- **Status:** Accepted
- **Date:** 2026-11-28

## Context

v1 was a Django 5 / Python 3.10+ application with a separate Docusaurus documentation site: `manage.py`, `requirements.txt`, `setup.sh` with package detection across distributions, Gunicorn, WhiteNoise, ReportLab PDF generation, and a Locust performance suite. The product is small, sensitive to privacy, and maintained by one team. Two languages and two deployment pipelines meant that schema, validation, UI, and rules could drift apart. The v2 build also introduces keyed pseudonymity, deduplication and history that only grows. These concerns cut across the system and benefit from one type system.

## Decision

Implement v2 entirely in TypeScript on Next.js 16 App Router with React 19, Tailwind 4, Prisma 7, Zod, Better Auth, and Vitest. Node 22+ is the only runtime requirement. Python is not used anywhere in the application or its build.

## Alternatives considered

1. **Keep Django and add the new features.** Rejected: the pseudonym, HMAC and dedup logic and the UI would still be split across Python templates and vanilla JS, and the heavy setup script would remain.
2. **Django REST backend + separate frontend.** Rejected: two deployment units and a duplicated validation layer for a system where privacy rules must be applied in exactly one place.
3. **Node backend with a frontend not built in React.** Rejected: the App Router's Server Components and Actions model fits the requirement that cookie mutation and identity resolution stay on the server.

## Consequences

- One language across schema, env validation, request handling, UI, rules, and tests; `npm run typecheck` covers the whole surface.
- Existing Django knowledge and assets (taxonomy, resource list, concealment rules, PRG- codes) must be deliberately ported. See [MIGRATION_FROM_V1.md](../MIGRATION_FROM_V1.md).
- Contributors need Node 22+ instead of Python; the old `setup.sh` flow no longer applies.
- PDF generation has no direct equivalent; `GET /api/exports` provides redacted CSV/JSON downloads backed by `src/lib/export.ts`.
- Performance characteristics of v1 (Argon2 login, Gunicorn workers, Locust numbers) do not transfer; a new baseline must be measured.
