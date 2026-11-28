# ADR 0004. Pin Prisma 7 stable, not a release candidate

- **Status:** Accepted
- **Date:** 2026-11-28

## Context

The rewrite needed a data layer with type checks for a complex schema with many enum states and histories that only grow. Prisma 7 introduced a new client generator (`prisma-client`) and a driver adapter architecture. During that transition, release candidates were available; adopting an RC would have provided early access but pinned the project to an API that could change before general availability.

## Decision

Pin **Prisma 7.10.1** (stable) for both `prisma` and `@prisma/client`, with `@prisma/adapter-pg` 7.10.1 and `pg` 8.23.1 as the PostgreSQL driver adapter. Use the new generator:

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}
```

`prisma7.config.ts` uses `defineConfig` from `prisma/config`, points at `prisma/schema.prisma`, declares migration path/seed, and reads `DATABASE_URL` through `env()`. The generated client is gitignored and produced by `npm run db:generate` at build time.

## Alternatives considered

1. **Use a Prisma 7 release candidate.** Rejected: unstable generator and config APIs would force churn and make `db:generate` output differ across machines.
2. **Stay on Prisma 6 with the Rust engine.** Rejected: misses the stable path with a driver adapter and would require revisiting the data layer later.
3. **Use raw SQL or another TypeScript ORM.** Rejected: a model with many enums and relations benefits from generated types and Prisma Migrate. Hand written SQL weakens the type checking goal of ADR 0001.

## Consequences

- `@/*` imports resolve to `src/generated/prisma/client`, so a clean checkout **must** run `npm run db:generate` before `typecheck`/`build`.
- `db:migrate` (`prisma migrate dev`) is for local development; production uses `db:deploy` (`prisma migrate deploy`).
- Connection management is handled by `pg` pools created per process in `src/lib/prisma.ts`; size pools for process count, not just one instance (see [ARCHITECTURE §6](../ARCHITECTURE.md#6-multi-process-caveats)).
- Dependency upgrades should be deliberate. Prisma's generated output path and config API are sensitive to the version.
- The stable pin does not eliminate schema churn. Enum additions still require migrations and client regeneration.
