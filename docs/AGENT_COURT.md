# Agent court

Implemented in `src/lib/agent-court/**` (`types.ts`, `rules.ts`, `roles.ts`, `privacy.ts`, `llm.ts`, `orchestrator.ts`), triggered by `POST /api/agent-court/run`, and persisted through `AgentRun` → `AgentVerdict` → `AgentFinding`.

The agent court is a set of six specialised reviewers that examine an incident and return **advisory** verdicts. It does not decide status, moderation, or concealment. A human does.

## 1. The six roles

From `AGENT_ROLES` in `types.ts` and `agentRoleConfig` in `src/lib/constants.ts` (the `AgentRole` enum in the schema). They deliberate in this order:

| Order | Role | Short | Remit |
| --- | --- | --- | --- |
| 1 | `INTAKE` | IN | Completeness, taxonomy and immediate safety |
| 2 | `INVESTIGATOR` | IV | Correlation, duplicates and pattern risk |
| 3 | `CRITIC` | CR | Challenges findings, false positives and bias |
| 4 | `RESEARCHER` | RS | Maps harms and platforms to support resources |
| 5 | `FIXER` | FX | Concrete remediation and safety actions |
| 6 | `JUDGE` | JU | Synthesised recommendation — advisory only |

`AgentVerdict` has `@@unique([runId, role])`. Each verdict stores `riskScore` (0–100), `confidence` (0–1), `summary`, `recommendation`, an `output` Json blob, and `latencyMs`. Findings attach to the INTAKE verdict, carry a stable `code`, a `FindingSeverity` (`INFO`…`CRITICAL`), a static PII-free message, and `evidence` restricted to booleans, numbers, and closed enum tokens.

- **Critic** downgrades a fixed set of weak codes (`SPARSE_NARRATIVE`, `CONCEALMENT_REQUEST`, `REPEATED_REPORTER`, `DUPLICATE_SIMILARITY`, `HARM_PTSD_SYMPTOMS`) and any code the LLM flags as a possible false positive; it never removes a finding.
- **Judge** computes a weighted average (Critic 1.4, Researcher 0.6, others 1.0), blends in LLM suggestions at 20% risk / 10% confidence when available, and states explicitly: "Advisory — human decision required."

## 2. Rules-first design

```
Incident (server-side, full context)
      │
      ├─▶ runRules(context) → deterministic findings (always)
      │
      ├─▶ buildAgentPayload(context, findings) → redacted payload
      │        │
      │        └─▶ assessWithLlm(payload) → structured assessment or degraded
      │
      └─▶ runRole(role, context, findings, llm, prior) × 6
               │
               ▼
       AgentRun / AgentVerdict / AgentFinding (humanReview = PENDING)
```

`AGENT_RULES_FIRST` defaults to `"true"` (`src/lib/env.ts`). Deterministic rules run unconditionally and are sorted by severity weight (INFO 0 … CRITICAL 4) then code, capped at `AGENT_MAX_FINDINGS` (default 8). The LLM can only add a small weighted nudge to the Judge's score, suggest false-positive codes, and suggest resource categories; it cannot remove a finding or change a rule's evidence. `AgentRun.provider` defaults to `"rules"` and `model` to `"deterministic-v1"`; the run records which engine was used.

`inputHash` is `HMAC(FINGERPRINT_SECRET, …)` over selected incident fields (including narrative, harms, duplicates) so reviewers can verify what the court saw without re-reading the report later.

## 3. Privacy boundary

`src/lib/agent-court/privacy.ts` builds **the only payload permitted to leave the server**:

```
subject:   { alias }
taxonomy:  { platformCategory, classification, actorInvolvement,
             severityRating, severityBand, concealmentStatus,
             concealmentRequested, isAnonymous }
harms:     { count, categories[], types[], maxSeverityScore, ongoingCount,
             physicalSafetyPresent, ptsdSymptomsPresent }
duplicates:{ count, exactCount, similarityCount, maxScore }
reporter:  { priorIncidentCount }
signals:   { hasEvidence, narrativeLengthBucket, distressMatchCount,
             unsafeEmailPresent, unsafePhonePresent, unsafeUrlPresent }
findings:  [{ code, severity }]
```

Structurally absent: narrative, name, email, phone, IP, evidence keys, tokens, reference codes, finding messages and finding evidence. Harm types pass through a closed allowlist (`psychological | tangible | other`); LLM-suggested resource categories are allowlisted to `^[a-z][a-z0-9_]{0,39}$`.

`redactForLog()` is a recursive log sanitiser: booleans, numbers, closed uppercase enum tokens and `ANON-/USR-XXXXXX` aliases survive; every other string becomes `[REDACTED]`. Depth (4), array length (20), and object keys (40) are bounded to prevent log-based memory exhaustion. Orchestrator error messages pass through it before being stored on `AgentRun.error`.

With the default `AGENT_LLM_PROVIDER=none`, `assessWithLlm()` returns `null` immediately — **no report data leaves the process**.

## 4. Provider-agnostic adapter

`src/lib/agent-court/llm.ts` uses global `fetch` only — no vendor SDK dependency.

| Provider | Endpoint (default) | Auth header |
| --- | --- | --- |
| `openai` | `https://api.openai.com/v1/chat/completions` | `Authorization: Bearer <key>` |
| `anthropic` | `https://api.anthropic.com/v1/messages` | `x-api-key`, `anthropic-version: 2023-06-01` |
| `gemini` | `https://generativelanguage.googleapis.com/v1beta/models/<model>:generateContent` | `?key=` |

`AGENT_LLM_BASE_URL` overrides the base URL, allowing any OpenAI-compatible endpoint. Temperature is 0; OpenAI/Gemini request JSON output. Response text is validated with Zod and must contain only the documented structured fields (`suggestedRiskScore` 0–100, `confidence` 0–1, `narrativeRisk` enum, `falsePositiveCodes`, `resourceCategories`). Unknown codes and unsafe category strings are filtered out. `AGENT_LLM_TIMEOUT_MS` (default 12 s) is enforced via `AbortSignal.timeout`.

Adding a provider means adding one branch in `requestFor()` / `extractText()` — roles, rules, and persistence are unchanged. Deployments should firewall egress to approved hosts.

## 5. Human-in-the-loop guarantee — precise scope

The orchestrator writes four things:

1. `AgentRun` (status → `RUNNING` → `COMPLETED`/`FAILED`) with verdicts and findings.
2. **`Incident.riskScore` = Judge's score** — an advisory numeric annotation.
3. `IncidentFlag(source="agent")` for HIGH/CRITICAL findings (`DISTRESS`, `UNSAFE_DISCLOSURE`, `DUPLICATE`, or `NEEDS_REVIEW`; risk level 80 or 60). These are review prompts, not decisions.
4. `IncidentEvent(AGENT_REVIEWED, INTERNAL)` and `AuditLog(AGENT_RUN)`.

It does **not** change `Incident.status`, `moderationStatus`, `concealmentStatus`, assignment, or case membership, and never touches `AgentRun.humanReview` — it starts `PENDING`. A human records the binding decision in the run detail panel: the `addNote` form action accepts `runId` + `humanReview` and transitions the run to `APPROVED`, `REJECTED`, or `OVERRIDDEN`, populating `reviewedById/reviewedAt/reviewNotes` and writing an `AGENT_VERDICT_OVERRIDE` audit entry.

In short: verdicts are advisory, but the advisory signals themselves are persisted so a moderator can see them. A human remains the only actor who may change a report's state.

## 6. Failure and degraded mode

| Condition | Behaviour |
| --- | --- |
| `AGENT_LLM_PROVIDER=none` or no API key | `assessWithLlm()` returns `null`; rules-only court |
| Unknown provider | Returns `null`; rules-only |
| Timeout / network error | Returns `degraded(reason: timeout|request_failed)`; rules stand |
| Invalid JSON / schema shape | Returns `degraded(invalid_json|invalid_shape)`; rules stand |
| Rules engine throws | `AgentRun.status=FAILED`, `error` set (redacted), `CourtResult` rejected; the report submission path is unaffected |
| Route handler error | `POST /api/agent-court/run` returns 500 with a redacted `detail` |

`CourtResult.degraded` tells the caller whether LLM augmentation was available. Failure is never silent: `degradedReason` is recorded on the assessment and `degraded` in the `AGENT_REVIEWED` event metadata.

## 7. How to add a rule

1. **Choose the owning role.** The current rules all feed every role through shared findings; a role-specific scoring change belongs in `roles.ts`. Do not add a role without a Prisma enum migration.
2. **Add a stable code** to `FINDING_CODES` in `types.ts`. Codes are the API of the court — tests, LLM false-positive suggestions, and reviewers key on them.
3. **Add the check** to `runRules()` in `rules.ts`. It receives `AgentContext` (server-side only, may inspect narrative via `scanNarrativeSignals`) and returns findings with a static message and evidence atoms only. Never copy narrative into a message or evidence field.
4. **Restrict evidence atoms** to `boolean | number | FindingSeverity | ConcealmentStatus | SeverityBand`.
5. **Map to a flag if needed** via `FLAG_FOR_CODE` in `orchestrator.ts` (HIGH/CRITICAL findings otherwise become `NEEDS_REVIEW`).
6. **Add tests** in `tests/agent-court/rules.test.ts` for trigger and non-trigger, and add a `privacy.test.ts` assertion that no new field leaks into `buildAgentPayload()`.
7. **Document the code** in the catalogue below.

### Rule catalogue (`FINDING_CODES`)

| Code | Trigger | Severity | Evidence |
| --- | --- | --- | --- |
| `DISTRESS_KEYWORDS` | Distress/self-harm keywords in narrative | CRITICAL when strong language, else HIGH | `keywordMatched`, `matchCount`, `strongLanguage` |
| `UNSAFE_EMAIL_DISCLOSURE` | Email pattern in narrative | HIGH | `emailPatternPresent` |
| `UNSAFE_PHONE_DISCLOSURE` | Phone pattern in narrative | HIGH | `phonePatternPresent` |
| `UNSAFE_URL_DISCLOSURE` | URL pattern in narrative | MEDIUM | `urlPatternPresent` |
| `CRITICAL_SEVERITY_RATING` | Reporter severity ≥ 4 | CRITICAL | `severityRating`, `severityBand` |
| `ONGOING_DURATION` | Any harm duration `ongoing` | HIGH | `ongoingHarmCount` |
| `AUTHORITY_FIGURE_ACTOR` | Actor is `authority_figure` | HIGH | `authorityFigureActor` |
| `REPEATED_REPORTER` | Prior reports from same pseudonym | HIGH if ≥3, else MEDIUM | `priorIncidentCount` |
| `DUPLICATE_EXACT` | Keyed fingerprint match | HIGH | `exactDuplicateCount`, `maxDuplicateScore` |
| `DUPLICATE_SIMILARITY` | Jaccard similarity ≥ 0.78 | MEDIUM | `similarityDuplicateCount`, `maxDuplicateScore` |
| `SPARSE_NARRATIVE` | Narrative < 80 characters | LOW | `narrativeLength` |
| `MISSING_EVIDENCE_SEVERE` | Severity ≥ 3 and no evidence key | HIGH | `severityRating`, `evidencePresent: false` |
| `CONCEALMENT_REQUEST` | `REQUESTED` or `anonymizeRequested` | LOW | `concealmentRequested` |
| `HARM_PHYSICAL_SAFETY` | Physical-safety harm category | HIGH | `physicalSafetyHarmCount` |
| `HARM_PTSD_SYMPTOMS` | Trauma-symptoms harm category | MEDIUM | `ptsdHarmCount` |
