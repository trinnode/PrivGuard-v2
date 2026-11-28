import type {
  AgentRole,
  ConcealmentStatus,
  FindingSeverity,
  IncidentStatus,
  ModerationStatus,
} from "@/generated/prisma/client";

export type {
  AgentRole,
  ConcealmentStatus,
  FindingSeverity,
  IncidentStatus,
  ModerationStatus,
};

/** All six court roles, in deliberation order. */
export const AGENT_ROLES = [
  "INTAKE",
  "INVESTIGATOR",
  "CRITIC",
  "RESEARCHER",
  "FIXER",
  "JUDGE",
] as const satisfies readonly AgentRole[];

/** Stable, machine-readable finding codes. Never free text. */
export const FINDING_CODES = [
  "DISTRESS_KEYWORDS",
  "UNSAFE_EMAIL_DISCLOSURE",
  "UNSAFE_PHONE_DISCLOSURE",
  "UNSAFE_URL_DISCLOSURE",
  "CRITICAL_SEVERITY_RATING",
  "ONGOING_DURATION",
  "AUTHORITY_FIGURE_ACTOR",
  "REPEATED_REPORTER",
  "DUPLICATE_EXACT",
  "DUPLICATE_SIMILARITY",
  "SPARSE_NARRATIVE",
  "MISSING_EVIDENCE_SEVERE",
  "CONCEALMENT_REQUEST",
  "HARM_PHYSICAL_SAFETY",
  "HARM_PTSD_SYMPTOMS",
] as const;

export type FindingCode = (typeof FINDING_CODES)[number];

/**
 * Evidence atoms are deliberately restricted to booleans, counts and closed
 * enum tokens. Narrative, names, emails, phone numbers, IPs, evidence keys and
 * tokens can never be represented here.
 */
export type EvidenceAtom =
  | boolean
  | number
  | FindingSeverity
  | ConcealmentStatus
  | SeverityBand;
export type FindingEvidence = Readonly<Record<string, EvidenceAtom>>;

export type HarmInput = Readonly<{
  harmCategory: string;
  harmType: string;
  severityScore: number;
  duration: string;
}>;

/** Mirrors `DuplicateCandidate` from `@/lib/dedup` without importing server env. */
export type DuplicateCandidateInput = Readonly<{
  incidentId: string;
  referenceCode: string;
  score: number;
  method: "exact_hash" | "similarity" | "reporter_repeat";
}>;

/**
 * Server-side context. Contains raw incident fields because the deterministic
 * rules must inspect them. Nothing here is sent to an LLM directly — use
 * `buildAgentPayload()` for that.
 */
export type AgentContext = Readonly<{
  incidentId: string;
  referenceCode: string;
  narrative: string;
  actorDescription: string | null;
  platformCategory: string;
  platformName: string | null;
  classification: string;
  actorInvolvement: string;
  severityRating: number;
  hasEvidence: boolean;
  evidenceMimePresent: boolean;
  dateOfOccurrence: string;
  status: IncidentStatus;
  moderationStatus: ModerationStatus;
  concealmentStatus: ConcealmentStatus;
  isAnonymous: boolean;
  anonymizeRequested: boolean;
  harms: readonly HarmInput[];
  duplicateCandidates: readonly DuplicateCandidateInput[];
  priorIncidentCount: number;
  /** Pseudonymous alias only (e.g. ANON-XXXXXX). Never a name or email. */
  reporterAlias: string;
}>;

export type AgentFinding = Readonly<{
  code: FindingCode;
  severity: FindingSeverity;
  /** Static, PII-free sentence describing the rule that fired. */
  message: string;
  evidence: FindingEvidence;
}>;

export type AgentVerdict = Readonly<{
  role: AgentRole;
  riskScore: number;
  confidence: number;
  summary: string;
  recommendation: string;
  output: Readonly<Record<string, unknown>>;
}>;

export type SeverityBand = "mild" | "moderate" | "severe" | "critical";
export type NarrativeLengthBucket = "short" | "medium" | "long";
export type NarrativeRisk = "low" | "medium" | "high" | "critical";

/** Derived signals shared by the rule engine and the privacy layer. */
export type NarrativeSignals = Readonly<{
  distressMatchCount: number;
  strongDistress: boolean;
  emailPresent: boolean;
  phonePresent: boolean;
  urlPresent: boolean;
}>;

/** The ONLY shape permitted to leave the server for an LLM provider. */
export type AgentPayload = Readonly<{
  subject: Readonly<{ alias: string }>;
  taxonomy: Readonly<{
    platformCategory: string;
    classification: string;
    actorInvolvement: string;
    severityRating: number;
    severityBand: SeverityBand;
    concealmentStatus: ConcealmentStatus;
    concealmentRequested: boolean;
    isAnonymous: boolean;
  }>;
  harms: Readonly<{
    count: number;
    categories: readonly string[];
    types: readonly string[];
    maxSeverityScore: number;
    ongoingCount: number;
    physicalSafetyPresent: boolean;
    ptsdSymptomsPresent: boolean;
  }>;
  duplicates: Readonly<{
    count: number;
    exactCount: number;
    similarityCount: number;
    maxScore: number;
  }>;
  reporter: Readonly<{ priorIncidentCount: number }>;
  signals: Readonly<{
    hasEvidence: boolean;
    narrativeLengthBucket: NarrativeLengthBucket;
    distressMatchCount: number;
    unsafeEmailPresent: boolean;
    unsafePhonePresent: boolean;
    unsafeUrlPresent: boolean;
  }>;
  findings: readonly Readonly<{ code: FindingCode; severity: FindingSeverity }>[];
}>;

export type LlmProvider = "openai" | "anthropic" | "gemini";
export type DegradedReason =
  | "provider_unavailable"
  | "request_failed"
  | "timeout"
  | "invalid_json"
  | "invalid_shape";

/** Structured (non-free-text) suggestions returned by an LLM provider. */
export type LlmAssessment = Readonly<{
  provider: LlmProvider;
  model: string;
  degraded: boolean;
  degradedReason: DegradedReason | null;
  suggestedRiskScore: number | null;
  confidence: number | null;
  narrativeRisk: NarrativeRisk | null;
  falsePositiveCodes: readonly string[];
  resourceCategories: readonly string[];
}>;

export type RunAgentCourtInput = Readonly<{
  incidentId: string;
  triggeredById?: string | null;
}>;

export type CourtResult = Readonly<{
  runId: string;
  incidentId: string;
  status: "COMPLETED" | "FAILED";
  degraded: boolean;
  provider: string;
  model: string;
  findings: readonly AgentFinding[];
  verdicts: readonly AgentVerdict[];
  judge: AgentVerdict;
  riskScore: number;
  flagsCreated: readonly string[];
  durationMs: number;
  inputHash: string;
  error?: string;
}>;
