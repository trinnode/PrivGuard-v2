import type {
  AgentContext,
  AgentFinding,
  AgentRole,
  AgentVerdict,
  FindingSeverity,
  LlmAssessment,
} from "./types";

/**
 * The six advisory roles. Each consumes the same deterministic findings plus
 * an optional (possibly degraded) LLM assessment. All output is advisory:
 * the JUDGE states "advisory — human decision required" explicitly.
 */

const SEVERITY_WEIGHT: Record<FindingSeverity, number> = {
  INFO: 0,
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function baseRiskScore(context: AgentContext, findings: readonly AgentFinding[]): number {
  const ratingPart = clamp(context.severityRating * 6, 0, 24);
  const findingPart = findings.reduce(
    (total, finding) => total + SEVERITY_WEIGHT[finding.severity] * 5,
    0,
  );
  return clamp(Math.round(ratingPart + findingPart), 0, 100);
}

function resourceCategoriesFor(
  context: AgentContext,
  findings: readonly AgentFinding[],
  llm: LlmAssessment | null,
): readonly string[] {
  const categories = new Set<string>();
  const codes = new Set(findings.map((finding) => finding.code));
  const harmCategories = new Set(context.harms.map((harm) => harm.harmCategory));

  if (codes.has("DISTRESS_KEYWORDS") || harmCategories.has("distress")) {
    categories.add("crisis_support");
  }
  if (harmCategories.has("physical_safety") || harmCategories.has("fear_safety")) {
    categories.add("safety_planning");
  }
  if (
    harmCategories.has("ptsd_symptoms") ||
    harmCategories.has("anxiety") ||
    harmCategories.has("self_blame")
  ) {
    categories.add("trauma_support");
  }
  if (
    context.classification === "doxxing" ||
    context.classification === "doxxing_threat" ||
    context.classification === "outing"
  ) {
    categories.add("privacy_restoration");
  }
  if (
    context.classification === "harassment" ||
    context.classification === "cyberstalking" ||
    context.classification === "nonconsensual_sharing" ||
    context.classification === "revenge_porn"
  ) {
    categories.add("platform_reporting");
  }
  if (codes.has("UNSAFE_EMAIL_DISCLOSURE") || codes.has("UNSAFE_PHONE_DISCLOSURE")) {
    categories.add("contact_safety");
  }
  if (codes.has("DUPLICATE_EXACT") || codes.has("DUPLICATE_SIMILARITY")) {
    categories.add("case_linking");
  }

  // LLM suggestions are allowlisted to a closed token shape and merged in.
  if (llm && !llm.degraded) {
    for (const category of llm.resourceCategories) {
      if (/^[a-z][a-z0-9_]{0,39}$/.test(category)) categories.add(category);
    }
  }

  return [...categories].sort();
}

function intake(ctx: AgentContext, findings: readonly AgentFinding[]): AgentVerdict {
  const completeness =
    (ctx.narrative.trim().length >= 80 ? 0.25 : 0) +
    (ctx.hasEvidence ? 0.25 : 0) +
    (ctx.harms.length > 0 ? 0.25 : 0) +
    (ctx.actorInvolvement.length > 0 ? 0.25 : 0);
  const criticalCount = findings.filter((f) => f.severity === "CRITICAL").length;
  return {
    role: "INTAKE",
    riskScore: clamp(baseRiskScore(ctx, findings) + (ctx.hasEvidence ? 0 : 4), 0, 100),
    confidence: clamp(0.55 + completeness * 0.4, 0, 1),
    summary: `Intake review: ${findings.length} deterministic signals, completeness ${Math.round(completeness * 100)}%.`,
    recommendation:
      "Confirm taxonomy completeness and preserve any evidence without re-disclosing contact details.",
    output: {
      completeness: Number(completeness.toFixed(2)),
      signalCount: findings.length,
      immediateSafety: criticalCount > 0,
    },
  };
}

function investigator(
  ctx: AgentContext,
  findings: readonly AgentFinding[],
  llm: LlmAssessment | null,
): AgentVerdict {
  const exactCount = ctx.duplicateCandidates.filter((d) => d.method === "exact_hash").length;
  const similarityCount = ctx.duplicateCandidates.filter((d) => d.method === "similarity").length;
  const repeats = ctx.priorIncidentCount;
  const patternBonus = exactCount * 12 + similarityCount * 6 + Math.min(repeats, 5) * 4;
  const llmBonus = llm && !llm.degraded && llm.narrativeRisk === "critical" ? 5 : 0;
  return {
    role: "INVESTIGATOR",
    riskScore: clamp(baseRiskScore(ctx, findings) + patternBonus + llmBonus, 0, 100),
    confidence: clamp(
      0.6 + (ctx.duplicateCandidates.length > 0 ? 0.2 : 0.1) + Math.min(repeats, 3) * 0.03,
      0,
      1,
    ),
    summary: `Investigator review: ${exactCount} exact, ${similarityCount} similarity duplicates and ${repeats} prior reports from the same pseudonymous reporter.`,
    recommendation:
      "Correlate duplicate candidates with human review before any merge; similarity alone is not proof.",
    output: {
      exactDuplicateCount: exactCount,
      similarityDuplicateCount: similarityCount,
      priorIncidentCount: repeats,
      patternWeight: patternBonus,
    },
  };
}

const WEAK_CODES = new Set([
  "SPARSE_NARRATIVE",
  "CONCEALMENT_REQUEST",
  "REPEATED_REPORTER",
  "DUPLICATE_SIMILARITY",
  "HARM_PTSD_SYMPTOMS",
]);

function critic(
  ctx: AgentContext,
  findings: readonly AgentFinding[],
  llm: LlmAssessment | null,
): AgentVerdict {
  const weakCount = findings.filter((finding) => WEAK_CODES.has(finding.code)).length;
  const llmFlagged = new Set(llm?.falsePositiveCodes ?? []);
  const llmDowngrades = findings.filter((finding) => llmFlagged.has(finding.code)).length;
  const downgradeCount = weakCount + llmDowngrades;
  return {
    role: "CRITIC",
    riskScore: clamp(baseRiskScore(ctx, findings) - downgradeCount * 4, 0, 100),
    confidence: clamp(0.7 - weakCount * 0.03, 0.35, 0.9),
    summary: `Critic review: ${downgradeCount} weak or contested signals downgraded out of ${findings.length}.`,
    recommendation: "Treat every finding as advisory and verify context before escalating.",
    output: {
      downgradeCount,
      contestedCodes: findings
        .filter((finding) => llmFlagged.has(finding.code))
        .map((finding) => finding.code),
      biasRisks: [
        "repeated-reporter-weighting",
        "similarity-threshold",
        "taxonomy-stereotyping",
      ],
    },
  };
}

function researcher(
  ctx: AgentContext,
  findings: readonly AgentFinding[],
  llm: LlmAssessment | null,
): AgentVerdict {
  const categories = resourceCategoriesFor(ctx, findings, llm);
  return {
    role: "RESEARCHER",
    riskScore: clamp(Math.round(baseRiskScore(ctx, findings) * 0.8), 0, 100),
    confidence: clamp(0.65 + (categories.length > 0 ? 0.2 : 0), 0, 1),
    summary: `Researcher review: ${categories.length} resource categories mapped from taxonomy values.`,
    recommendation:
      "Present matched support resources to the reporter without requiring identity disclosure.",
    output: { resourceCategories: categories },
  };
}

function fixer(ctx: AgentContext, findings: readonly AgentFinding[]): AgentVerdict {
  const actions: string[] = [];
  const codes = new Set(findings.map((finding) => finding.code));
  const criticalCount = findings.filter((finding) => finding.severity === "CRITICAL").length;

  actions.push("Route to a human moderator for a final decision before any status change.");
  actions.push("Keep identity concealed where requested; do not request extra identifiers.");
  if (codes.has("DISTRESS_KEYWORDS") || codes.has("HARM_PHYSICAL_SAFETY")) {
    actions.push("Surface crisis and safety resources prominently to the reporter.");
  }
  if (codes.has("UNSAFE_EMAIL_DISCLOSURE") || codes.has("UNSAFE_PHONE_DISCLOSURE")) {
    actions.push("Redact contact-like strings from reporter-visible surfaces.");
  }
  if (codes.has("DUPLICATE_EXACT") || codes.has("DUPLICATE_SIMILARITY")) {
    actions.push("Link duplicate candidates for manual comparison rather than auto-merging.");
  }
  if (codes.has("MISSING_EVIDENCE_SEVERE")) {
    actions.push("Request additional evidence through a privacy-preserving channel.");
  }
  actions.push("Record any human override with a rationale in the audit trail.");

  return {
    role: "FIXER",
    riskScore: clamp(baseRiskScore(ctx, findings) + (criticalCount > 0 ? 5 : 0), 0, 100),
    confidence: 0.72,
    summary: `Fixer review: ${actions.length} concrete remediation steps prepared.`,
    recommendation:
      "Execute safety steps only after human approval; do not alter moderation or concealment automatically.",
    output: { actions },
  };
}

const JUDGE_WEIGHTS: Readonly<Record<string, number>> = {
  INTAKE: 1,
  INVESTIGATOR: 1,
  CRITIC: 1.4,
  RESEARCHER: 0.6,
  FIXER: 1,
};

function judge(
  ctx: AgentContext,
  findings: readonly AgentFinding[],
  llm: LlmAssessment | null,
  prior: readonly AgentVerdict[],
): AgentVerdict {
  const byRole = new Map(prior.map((verdict) => [verdict.role, verdict]));
  const deliberation = (["INTAKE", "INVESTIGATOR", "CRITIC", "RESEARCHER", "FIXER"] as const).map(
    (role) =>
      byRole.get(role) ?? {
        role: role as AgentRole,
        riskScore: baseRiskScore(ctx, findings),
        confidence: 0.6,
        summary: "",
        recommendation: "",
        output: {},
      },
  );

  let weightedScore = 0;
  let weightedConfidence = 0;
  let totalWeight = 0;
  const roleScores: Record<string, number> = {};
  for (const verdict of deliberation) {
    const weight = JUDGE_WEIGHTS[verdict.role] ?? 1;
    weightedScore += verdict.riskScore * weight;
    weightedConfidence += verdict.confidence * weight;
    totalWeight += weight;
    roleScores[verdict.role] = verdict.riskScore;
  }

  let riskScore = clamp(Math.round(weightedScore / (totalWeight || 1)), 0, 100);
  if (llm && !llm.degraded && llm.suggestedRiskScore !== null) {
    riskScore = clamp(Math.round(riskScore * 0.8 + llm.suggestedRiskScore * 0.2), 0, 100);
  }
  let confidence = clamp(weightedConfidence / (totalWeight || 1), 0, 1);
  if (llm && !llm.degraded && llm.confidence !== null) {
    confidence = clamp(confidence * 0.9 + llm.confidence * 0.1, 0, 1);
  }

  return {
    role: "JUDGE",
    riskScore,
    confidence,
    summary: `Advisory — human decision required. Synthesised ${riskScore}/100 across ${deliberation.length} roles with ${findings.length} findings.`,
    recommendation:
      "Advisory — human decision required. A moderator must decide before any status, moderation or concealment change.",
    output: {
      advisory: true,
      humanDecisionRequired: true,
      roleScores,
      degraded: llm?.degraded ?? false,
      resourceCategories: resourceCategoriesFor(ctx, findings, llm),
    },
  };
}

export function runRole(
  role: AgentRole,
  ctx: AgentContext,
  findings: readonly AgentFinding[],
  llm: LlmAssessment | null = null,
  prior: readonly AgentVerdict[] = [],
): AgentVerdict {
  switch (role) {
    case "INTAKE":
      return intake(ctx, findings);
    case "INVESTIGATOR":
      return investigator(ctx, findings, llm);
    case "CRITIC":
      return critic(ctx, findings, llm);
    case "RESEARCHER":
      return researcher(ctx, findings, llm);
    case "FIXER":
      return fixer(ctx, findings);
    case "JUDGE":
      return judge(ctx, findings, llm, prior);
    default:
      return intake(ctx, findings);
  }
}
