import type {
  AgentContext,
  AgentFinding,
  FindingCode,
  FindingEvidence,
  FindingSeverity,
  NarrativeSignals,
} from "./types";

/**
 * Deterministic rule engine. Every finding carries a stable code, a severity
 * and an evidence object made exclusively of booleans, counts and closed enum
 * tokens. Raw narrative is never copied into a finding.
 */

const DISTRESS_PATTERNS: readonly { pattern: RegExp; strong: boolean }[] = [
  { pattern: /\b(suicide|suicidal)\b/i, strong: true },
  {
    pattern: /\b(kill\s+myself|end\s+my\s+life|take\s+my\s+life|want\s+to\s+die|no\s+reason\s+to\s+live)\b/i,
    strong: true,
  },
  { pattern: /\b(self[-\s]?harm|self[-\s]?injur\w*)\b/i, strong: true },
  { pattern: /\b(hopeless|hopelessness|despair|desperate)\b/i, strong: false },
  { pattern: /\b(can'?t\s+go\s+on|cant\s+go\s+on|give\s+up\s+on\s+life)\b/i, strong: false },
];

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/;
const URL_RE = /(?:https?:\/\/|www\.)[^\s]+/i;

function countMatches(input: string, pattern: RegExp): number {
  const global = new RegExp(pattern.source, pattern.flags.includes("i") ? "gi" : "g");
  return input.match(global)?.length ?? 0;
}

/** Shared narrative scan. Used by the rules and by the privacy layer. */
export function scanNarrativeSignals(narrative: string): NarrativeSignals {
  let distressMatchCount = 0;
  let strongDistress = false;
  for (const { pattern, strong } of DISTRESS_PATTERNS) {
    const matches = countMatches(narrative, pattern);
    if (matches > 0) {
      distressMatchCount += matches;
      if (strong) strongDistress = true;
    }
  }
  return {
    distressMatchCount,
    strongDistress,
    emailPresent: EMAIL_RE.test(narrative),
    phonePresent: PHONE_RE.test(narrative),
    urlPresent: URL_RE.test(narrative),
  };
}

function makeFinding(
  code: FindingCode,
  severity: FindingSeverity,
  message: string,
  evidence: FindingEvidence,
): AgentFinding {
  return { code, severity, message, evidence };
}

export function runRules(context: AgentContext): AgentFinding[] {
  const findings: AgentFinding[] = [];
  const signals = scanNarrativeSignals(context.narrative);

  // 1. Distress / self-harm language.
  if (signals.distressMatchCount > 0) {
    findings.push(
      makeFinding(
        "DISTRESS_KEYWORDS",
        signals.strongDistress ? "CRITICAL" : "HIGH",
        "Narrative contains distress-related language; immediate human welfare review is advised.",
        {
          keywordMatched: true,
          matchCount: signals.distressMatchCount,
          strongLanguage: signals.strongDistress,
        },
      ),
    );
  }

  // 2. Unsafe disclosure of contact details inside the narrative.
  if (signals.emailPresent) {
    findings.push(
      makeFinding(
        "UNSAFE_EMAIL_DISCLOSURE",
        "HIGH",
        "Narrative appears to contain an email address; the reporter may be exposing contact details.",
        { emailPatternPresent: true },
      ),
    );
  }
  if (signals.phonePresent) {
    findings.push(
      makeFinding(
        "UNSAFE_PHONE_DISCLOSURE",
        "HIGH",
        "Narrative appears to contain a phone number; the reporter may be exposing contact details.",
        { phonePatternPresent: true },
      ),
    );
  }
  if (signals.urlPresent) {
    findings.push(
      makeFinding(
        "UNSAFE_URL_DISCLOSURE",
        "MEDIUM",
        "Narrative appears to contain a URL; confirm it is not an identity-bearing link.",
        { urlPatternPresent: true },
      ),
    );
  }

  // 3. Reporter-provided critical severity rating.
  if (context.severityRating >= 4) {
    findings.push(
      makeFinding(
        "CRITICAL_SEVERITY_RATING",
        "CRITICAL",
        "The reporter rated the incident at the highest severity level.",
        { severityRating: context.severityRating, severityBand: "critical" },
      ),
    );
  }

  // 4. Ongoing harm duration.
  const ongoingHarmCount = context.harms.filter((harm) => harm.duration === "ongoing").length;
  if (ongoingHarmCount > 0) {
    findings.push(
      makeFinding(
        "ONGOING_DURATION",
        "HIGH",
        "At least one harm is recorded as still ongoing.",
        { ongoingHarmCount },
      ),
    );
  }

  // 5. Authority-figure actor involvement.
  if (context.actorInvolvement === "authority_figure") {
    findings.push(
      makeFinding(
        "AUTHORITY_FIGURE_ACTOR",
        "HIGH",
        "The reported actor is an authority figure, which raises power-imbalance risk.",
        { authorityFigureActor: true },
      ),
    );
  }

  // 6. Repeated reporter (prior incidents from the same pseudonymous identity).
  if (context.priorIncidentCount > 0) {
    findings.push(
      makeFinding(
        "REPEATED_REPORTER",
        context.priorIncidentCount >= 3 ? "HIGH" : "MEDIUM",
        "The same pseudonymous reporter has submitted previous incident reports.",
        { priorIncidentCount: context.priorIncidentCount },
      ),
    );
  }

  // 7. Duplicate candidates.
  const exactCount = context.duplicateCandidates.filter((d) => d.method === "exact_hash").length;
  const similarityCount = context.duplicateCandidates.filter((d) => d.method === "similarity").length;
  const maxScore = context.duplicateCandidates.reduce((max, d) => Math.max(max, d.score), 0);
  if (exactCount > 0) {
    findings.push(
      makeFinding(
        "DUPLICATE_EXACT",
        "HIGH",
        "A keyed content fingerprint exactly matches an existing incident.",
        { exactDuplicateCount: exactCount, maxDuplicateScore: Number(maxScore.toFixed(3)) },
      ),
    );
  }
  if (similarityCount > 0) {
    findings.push(
      makeFinding(
        "DUPLICATE_SIMILARITY",
        "MEDIUM",
        "One or more incidents are lexically similar; similarity is not proof of a duplicate.",
        { similarityDuplicateCount: similarityCount, maxDuplicateScore: Number(maxScore.toFixed(3)) },
      ),
    );
  }

  // 8. Sparse narrative.
  const narrativeLength = context.narrative.trim().length;
  if (narrativeLength < 80) {
    findings.push(
      makeFinding(
        "SPARSE_NARRATIVE",
        "LOW",
        "The narrative is short; material context may be missing.",
        { narrativeLength },
      ),
    );
  }

  // 9. Severe case with no attached evidence.
  if (context.severityRating >= 3 && !context.hasEvidence) {
    findings.push(
      makeFinding(
        "MISSING_EVIDENCE_SEVERE",
        "HIGH",
        "A severe incident has no attached evidence key.",
        { severityRating: context.severityRating, evidencePresent: false },
      ),
    );
  }

  // 10. Concealment request — a handling constraint, not a risk amplifier.
  if (context.concealmentStatus === "REQUESTED" || context.anonymizeRequested) {
    findings.push(
      makeFinding(
        "CONCEALMENT_REQUEST",
        "LOW",
        "Concealment was requested; downstream handling must not re-identify the reporter.",
        { concealmentRequested: true },
      ),
    );
  }

  // 11. High-risk harm categories (taxonomy values only).
  const physicalSafetyCount = context.harms.filter((h) => h.harmCategory === "physical_safety").length;
  if (physicalSafetyCount > 0) {
    findings.push(
      makeFinding(
        "HARM_PHYSICAL_SAFETY",
        "HIGH",
        "A real-world physical safety harm has been recorded.",
        { physicalSafetyHarmCount: physicalSafetyCount },
      ),
    );
  }
  const ptsdCount = context.harms.filter((h) => h.harmCategory === "ptsd_symptoms").length;
  if (ptsdCount > 0) {
    findings.push(
      makeFinding(
        "HARM_PTSD_SYMPTOMS",
        "MEDIUM",
        "Trauma-related symptoms have been recorded.",
        { ptsdHarmCount: ptsdCount },
      ),
    );
  }

  return findings;
}
