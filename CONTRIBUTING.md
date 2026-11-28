# Contributing

Thanks for helping improve PrivGuard. This is a privacy-sensitive system, so the
bar for changes is intentionally strict.

## Ground rules

- **No Python.** Application code is TypeScript on Node 22+.
- **Privacy is a storage invariant.** Never add raw IP, email, name, phone,
  narrative, reporter token or evidence key to logs, analytics payloads,
  agent inputs, or cross-report keys. Use `hmac()` and `redactText()`.
- **Agents are advisory.** Runtime agent code must never change status,
  moderation, concealment, assignment, or `humanReview`.
- **Write decisions down.** Non-obvious choices get an ADR in `docs/adr/`.
- **Use Lucide for icons.** No hand-drawn SVG paths or Unicode glyphs as icons.
- **Respect the token system** in `src/app/globals.css`; no raw hex in components.

## Local setup

```bash
docker compose up -d
cp .env.example .env        # fill in the four secrets
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

## Before opening a pull request

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

CI runs the same four checks on every push and pull request. Add or update tests
when you change rules, redaction, identity, deduplication, or moderation logic.

## Commit style

Use short imperative subjects (`add concealment transition guard`, `fix receipt
ownership check`). Reference the finding or issue when there is one.

## Security

Do not open public issues for vulnerabilities. Contact the maintainers privately.
Never commit real secrets — `.env` is gitignored; `.env.example` holds placeholders only.
