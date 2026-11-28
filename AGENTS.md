# Agent operating contract — PrivGuard v2

This repository is built by a **court of agents**. Each agent has an exclusive
file set. Never edit a file outside your assigned set. The human is the final
judge; agents propose, implement, critique, and verify.

## Standing rules

1. **No Python.** Everything is TypeScript / Node 26 / Next.js 16.
2. **Privacy first.** No raw IP, email, name, phone, narrative, evidence key,
   or reporter token in logs, analytics, agent payloads, or cross-report keys.
   Correlation uses keyed HMAC (`IDENTITY_SECRET`, `FINGERPRINT_SECRET`).
3. **Append-only history.** Status, concealment, assignment, moderation, and
   agent decisions are recorded as events/decisions, never only overwritten.
4. **Advisory agents.** Agent court output never mutates privacy, status, or
   moderation state. Only an authenticated ADMIN/MODERATOR may apply it.
5. **Design tokens only.** Use the Tailwind theme in `src/app/globals.css`.
   No default font stacks, no emoji icons, no bypass colours.
6. **Strict TypeScript.** No `any`, no unsound casts, no ignored errors.

## Court roles (build-time)

| Role | Owns | Duty |
| --- | --- | --- |
| Design engineer | `src/components/**` | Accessible token-based component library |
| Domain engineer | `src/lib/services/**`, `src/app/actions/**`, `src/app/api/incidents/**`, `src/app/api/identity/**` | Core logic, privacy, append-only writes |
| Court engineer | `src/lib/agent-court/**`, `src/app/api/agent-court/**`, `tests/agent-court/**` | Six-role advisory engine, rules-first |
| Frontend storyteller | landing, auth, report wizard, receipt, track pages | Public experience |
| Operations UI | `src/app/(app)/**`, `src/components/app/**` | Dashboard, review, court console |
| Scribe architect | `README.md`, `docs/**` | Truthful documentation and ADRs |
| Judge (lead agent) | foundation, integration, verification | Reconciles conflicts, runs builds/tests |

## Runtime court roles

`INTAKE → INVESTIGATOR → CRITIC → RESEARCHER → FIXER → JUDGE`.
See `docs/AGENT_COURT.md`. Deterministic rules run first; an optional
provider-agnostic LLM refines verdicts over a redacted payload only.

## Commands

```bash
npm run dev          # http://localhost:3000
npm run typecheck    # strict TS
npm run lint
npm test
npm run db:migrate
npm run db:seed
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
