# ADR 0003 — Rules-first, human-supervised agent court

- **Status:** Accepted
- **Date:** 2026-11-28

## Context

v2 wants machine-assisted triage: completeness checks, duplicate detection, harm-to-resource mapping, and safety escalation. The data is highly sensitive (narratives of harassment, stalking, and abuse) and the domain is prone to false positives and bias. An autonomous decision-maker could wrongly deny concealment, misclassify a report, or expose a reporter. Deterministic rules are auditable and reproducible; LLMs are flexible but non-deterministic and may send data off-process.

## Decision

Model six advisory roles (`INTAKE`, `INVESTIGATOR`, `CRITIC`, `RESEARCHER`, `FIXER`, `JUDGE`) that run deterministic rules **first** and always. An optional provider-agnostic LLM adapter may only process a **redacted payload** and may add findings but not suppress rule output or change incident state.

- Defaults: `AGENT_LLM_PROVIDER=none`, `AGENT_RULES_FIRST=true`, 12 s timeout, max 8 findings.
- Persistence: `AgentRun` (`provider`, `model`, `inputHash`, `humanReview=PENDING`) → `AgentVerdict` (one per role) → `AgentFinding` (stable code + severity + non-identifying evidence).
- The only incident mutation is an advisory `riskScore` (the Judge's score). HIGH/CRITICAL findings also create `IncidentFlag(source="agent")` rows as review prompts, plus `AGENT_REVIEWED` and `AGENT_RUN` history. Status, moderation, concealment, and `AgentRun.humanReview` are never changed by the court. A separate staff-only human-review action moves `humanReview` to APPROVED/REJECTED/OVERRIDDEN with an `AGENT_VERDICT_OVERRIDE` audit entry.
- Failure degrades to rules-only; a court outage never blocks report submission.

## Alternatives considered

1. **LLM-only triage with automatic actions.** Rejected: non-reproducible, unauditable, and unacceptable privacy/consent risk in a reporter-safety system.
2. **Rules-only, no LLM.** Viable and used by default, but rejected as the only option — harm/resource mapping benefits from flexible language understanding when operators opt in.
3. **Vendor-specific SDK calls from each role.** Rejected: couples role logic to a provider, complicates testing, and makes egress control harder.
4. **Let the Judge apply status/concealment changes.** Rejected: conflicts with the human-reviewed concealment state machine and v1's sticky-admin-decision requirement.

## Consequences

- Verdicts are consistently reproducible for the rules portion; `inputHash` lets reviewers verify what the court saw.
- Adding a provider requires only a new adapter; adding a check requires only a new pure rule with a stable code (see [AGENT_COURT.md §7](../AGENT_COURT.md#7-how-to-add-a-rule)).
- The redactor is now a critical security boundary: it must be tested for every field added to the payload.
- Human review is a throughput bottleneck by design; that is accepted in exchange for safety and auditability. Runs remain `PENDING` until a staff member records an explicit decision.
- Storing six verdict rows and findings per run increases DB volume; old runs are retained as audit history, not deleted by default.
