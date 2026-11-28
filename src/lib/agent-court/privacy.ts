import { scanNarrativeSignals } from "./rules";
import type {
  AgentContext,
  AgentFinding,
  AgentPayload,
  NarrativeLengthBucket,
  SeverityBand,
} from "./types";

/** Closed enum of harm types; anything outside this set is dropped. */
const SAFE_HARM_TYPES = new Set(["psychological", "tangible", "other"]);

function severityBand(rating: number): SeverityBand {
  if (rating >= 4) return "critical";
  if (rating >= 3) return "severe";
  if (rating >= 2) return "moderate";
  return "mild";
}

function lengthBucket(length: number): NarrativeLengthBucket {
  if (length < 80) return "short";
  if (length < 600) return "medium";
  return "long";
}

/**
 * Build the only payload permitted to leave the server for an LLM.
 * It contains a pseudonymous alias, taxonomy values, severity numbers, harm
 * categories, counts, duplicate scores and booleans. Narrative text, names,
 * emails, phone numbers, IPs, evidence keys, tokens and reference codes are
 * structurally absent — not merely masked after the fact.
 */
export function buildAgentPayload(
  context: AgentContext,
  findings: readonly AgentFinding[] = [],
): AgentPayload {
  const signals = scanNarrativeSignals(context.narrative);
  const categories = [...new Set(context.harms.map((h) => h.harmCategory))].sort();
  const types = [
    ...new Set(context.harms.map((h) => h.harmType).filter((t) => SAFE_HARM_TYPES.has(t))),
  ].sort();
  const maxSeverityScore = context.harms.reduce((max, h) => Math.max(max, h.severityScore), 0);
  const ongoingCount = context.harms.filter((h) => h.duration === "ongoing").length;

  const exactCount = context.duplicateCandidates.filter((d) => d.method === "exact_hash").length;
  const similarityCount = context.duplicateCandidates.filter((d) => d.method === "similarity").length;
  const maxScore = context.duplicateCandidates.reduce((max, d) => Math.max(max, d.score), 0);

  return {
    subject: { alias: context.reporterAlias },
    taxonomy: {
      platformCategory: context.platformCategory,
      classification: context.classification,
      actorInvolvement: context.actorInvolvement,
      severityRating: context.severityRating,
      severityBand: severityBand(context.severityRating),
      concealmentStatus: context.concealmentStatus,
      concealmentRequested:
        context.concealmentStatus === "REQUESTED" || context.anonymizeRequested,
      isAnonymous: context.isAnonymous,
    },
    harms: {
      count: context.harms.length,
      categories,
      types,
      maxSeverityScore,
      ongoingCount,
      physicalSafetyPresent: categories.includes("physical_safety"),
      ptsdSymptomsPresent: categories.includes("ptsd_symptoms"),
    },
    duplicates: {
      count: context.duplicateCandidates.length,
      exactCount,
      similarityCount,
      maxScore: Number(maxScore.toFixed(3)),
    },
    reporter: { priorIncidentCount: context.priorIncidentCount },
    signals: {
      hasEvidence: context.hasEvidence,
      narrativeLengthBucket: lengthBucket(context.narrative.trim().length),
      distressMatchCount: signals.distressMatchCount,
      unsafeEmailPresent: signals.emailPresent,
      unsafePhonePresent: signals.phonePresent,
      unsafeUrlPresent: signals.urlPresent,
    },
    // Codes and severities only; finding messages and evidence are excluded.
    findings: findings.map((finding) => ({ code: finding.code, severity: finding.severity })),
  };
}

const SAFE_TOKEN = /^(?:[A-Z][A-Z0-9_]*|(?:ANON|USR)-[A-Z2-9]{6})$/;

/**
 * Recursive log sanitiser. Booleans, numbers, closed uppercase enum tokens and
 * pseudonymous aliases survive; every other string becomes "[REDACTED]".
 * Depth and collection sizes are bounded so logging cannot be used as a
 * memory-exhaustion vector.
 */
export function redactForLog(input: unknown, depth = 0): unknown {
  if (depth > 4) return "[REDACTED]";
  if (input === null) return null;
  if (input === undefined) return undefined;
  if (typeof input === "boolean" || typeof input === "number") return input;
  if (typeof input === "string") return SAFE_TOKEN.test(input) ? input : "[REDACTED]";
  if (Array.isArray(input)) {
    return input.slice(0, 20).map((value) => redactForLog(value, depth + 1));
  }
  if (typeof input === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>).slice(0, 40)) {
      out[key] = redactForLog(value, depth + 1);
    }
    return out;
  }
  return "[REDACTED]";
}
