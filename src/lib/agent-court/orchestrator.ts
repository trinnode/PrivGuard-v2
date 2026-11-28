import { Prisma, type FlagType } from "@/generated/prisma/client";
import { hmac } from "../crypto";
import { findDuplicateCandidates } from "../dedup";
import { getServerEnv } from "../env";
import { prisma } from "../prisma";
import { assessWithLlm } from "./llm";
import { buildAgentPayload, redactForLog } from "./privacy";
import { runRules } from "./rules";
import { runRole } from "./roles";
import type {
  AgentContext,
  AgentVerdict,
  CourtResult,
  FindingCode,
  FindingSeverity,
  RunAgentCourtInput,
} from "./types";
import { AGENT_ROLES } from "./types";

const SEVERITY_WEIGHT: Record<FindingSeverity, number> = {
  INFO: 0,
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

const FLAG_FOR_CODE: Partial<Record<FindingCode, FlagType>> = {
  DISTRESS_KEYWORDS: "DISTRESS",
  UNSAFE_EMAIL_DISCLOSURE: "UNSAFE_DISCLOSURE",
  UNSAFE_PHONE_DISCLOSURE: "UNSAFE_DISCLOSURE",
  UNSAFE_URL_DISCLOSURE: "UNSAFE_DISCLOSURE",
  DUPLICATE_EXACT: "DUPLICATE",
  DUPLICATE_SIMILARITY: "DUPLICATE",
};

function json(value: unknown): Prisma.InputJsonValue {
  return value as unknown as Prisma.InputJsonValue;
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return String(redactForLog(message)).slice(0, 1000);
}

/**
 * Runs the in-product agent court. Advisory only: risk score, flags and an
 * audit event are written, but status, moderation, concealment and human
 * review (which stays PENDING) are never changed here.
 */
export async function runAgentCourt(input: RunAgentCourtInput): Promise<CourtResult> {
  const startedAt = Date.now();
  let runId: string | null = null;

  try {
    const env = getServerEnv();

    const incident = await prisma.incident.findUnique({
      where: { id: input.incidentId },
      include: { harms: true, reporter: true },
    });
    if (!incident) throw new Error("Incident not found");

    const priorIncidentCount = incident.reporterId
      ? await prisma.incident.count({
          where: { reporterId: incident.reporterId, id: { not: incident.id } },
        })
      : 0;

    const duplicateCandidates = await findDuplicateCandidates(prisma, {
      classification: incident.classification,
      platformCategory: incident.platformCategory,
      dateOfOccurrence: incident.dateOfOccurrence.toISOString(),
      narrative: incident.narrative,
      contentHash: incident.contentHash,
      reporterId: incident.reporterId,
      excludeIncidentId: incident.id,
    });

    const context: AgentContext = {
      incidentId: incident.id,
      referenceCode: incident.referenceCode,
      narrative: incident.narrative,
      actorDescription: incident.actorDescription,
      platformCategory: incident.platformCategory,
      platformName: incident.platformName,
      classification: incident.classification,
      actorInvolvement: incident.actorInvolvement,
      severityRating: incident.severityRating,
      hasEvidence: Boolean(incident.evidenceKey),
      evidenceMimePresent: Boolean(incident.evidenceMime),
      dateOfOccurrence: incident.dateOfOccurrence.toISOString(),
      status: incident.status,
      moderationStatus: incident.moderationStatus,
      concealmentStatus: incident.concealmentStatus,
      isAnonymous: incident.isAnonymous,
      anonymizeRequested: incident.anonymizeRequested,
      harms: incident.harms.map((harm: {
        harmCategory: string;
        harmType: string;
        severityScore: number;
        duration: string;
      }) => ({
        harmCategory: harm.harmCategory,
        harmType: harm.harmType,
        severityScore: harm.severityScore,
        duration: harm.duration,
      })),
      duplicateCandidates: duplicateCandidates.map((candidate) => ({
        incidentId: candidate.incidentId,
        referenceCode: candidate.referenceCode,
        score: candidate.score,
        method: candidate.method,
      })),
      priorIncidentCount,
      reporterAlias: incident.reporter?.alias ?? "ANON-UNAVAILABLE",
    };

    const inputHash = hmac(
      env.FINGERPRINT_SECRET,
      JSON.stringify({
        incidentId: context.incidentId,
        classification: context.classification,
        platformCategory: context.platformCategory,
        severityRating: context.severityRating,
        narrative: context.narrative,
        harmCount: context.harms.length,
        duplicateCount: context.duplicateCandidates.length,
        priorIncidentCount: context.priorIncidentCount,
        concealmentStatus: context.concealmentStatus,
      }),
    );

    const provider = env.AGENT_LLM_PROVIDER;
    const model = env.AGENT_LLM_MODEL || "deterministic-v1";

    const run = await prisma.agentRun.create({
      data: {
        incidentId: incident.id,
        triggeredById: input.triggeredById ?? null,
        status: "RUNNING",
        provider,
        model,
        inputHash,
      },
    });
    runId = run.id;

    // Rules-first is the default safety posture. Operators may disable it to
    // experiment with LLM-only assessment; deterministic flags are then absent.
    const allFindings = env.AGENT_RULES_FIRST ? runRules(context) : [];
    const findings = [...allFindings]
      .sort(
        (a, b) =>
          SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity] ||
          a.code.localeCompare(b.code),
      )
      .slice(0, env.AGENT_MAX_FINDINGS);

    const payload = buildAgentPayload(context, findings);
    const llm = await assessWithLlm(payload);

    const verdicts: AgentVerdict[] = [];
    for (const role of AGENT_ROLES) {
      verdicts.push(runRole(role, context, findings, llm, verdicts));
    }

    let intakeVerdictId: string | null = null;
    for (const verdict of verdicts) {
      const persisted = await prisma.agentVerdict.create({
        data: {
          runId: run.id,
          role: verdict.role,
          riskScore: verdict.riskScore,
          confidence: verdict.confidence,
          summary: verdict.summary,
          recommendation: verdict.recommendation,
          output: json(verdict.output),
        },
      });
      if (verdict.role === "INTAKE") intakeVerdictId = persisted.id;
    }

    for (const finding of findings) {
      await prisma.agentFinding.create({
        data: {
          runId: run.id,
          verdictId: intakeVerdictId,
          code: finding.code,
          severity: finding.severity,
          message: finding.message,
          evidence: json(finding.evidence),
        },
      });
    }

    const judge = verdicts.find((verdict) => verdict.role === "JUDGE") ?? verdicts.at(-1);
    if (!judge) throw new Error("Judge verdict was not produced");

    // The only incident mutation: an advisory risk score. Human decision stays PENDING.
    await prisma.incident.update({
      where: { id: incident.id },
      data: { riskScore: judge.riskScore },
    });

    await prisma.incidentEvent.create({
      data: {
        incidentId: incident.id,
        eventType: "AGENT_REVIEWED",
        visibility: "INTERNAL",
        metadata: json({
          runId: run.id,
          judgeRiskScore: judge.riskScore,
          findingCount: findings.length,
          degraded: llm?.degraded ?? false,
          provider,
        }),
      },
    });

    const flagTypes = new Set<FlagType>();
    for (const finding of findings) {
      if (finding.severity !== "HIGH" && finding.severity !== "CRITICAL") continue;
      const flagType = FLAG_FOR_CODE[finding.code] ?? "NEEDS_REVIEW";
      flagTypes.add(flagType);
    }
    for (const flagType of flagTypes) {
      await prisma.incidentFlag.create({
        data: {
          incidentId: incident.id,
          flagType,
          reason: "Agent rule finding at high or critical severity; human review required.",
          riskLevel: flagType === "NEEDS_REVIEW" ? 60 : 80,
          source: "agent",
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        eventType: "AGENT_RUN",
        incidentId: incident.id,
        actorUserId: input.triggeredById ?? null,
        actionSummary: "Agent court completed; advisory verdicts recorded.",
        after: json({
          runId: run.id,
          riskScore: judge.riskScore,
          verdictCount: verdicts.length,
          findingCount: findings.length,
          flagsCreated: [...flagTypes],
        }),
      },
    });

    const durationMs = Date.now() - startedAt;
    await prisma.agentRun.update({
      where: { id: run.id },
      data: {
        status: "COMPLETED",
        finishedAt: new Date(),
        durationMs,
        summary: judge.summary,
      },
    });

    return {
      runId: run.id,
      incidentId: incident.id,
      status: "COMPLETED",
      degraded: llm?.degraded ?? false,
      provider,
      model,
      findings,
      verdicts,
      judge,
      riskScore: judge.riskScore,
      flagsCreated: [...flagTypes],
      durationMs,
      inputHash,
    };
  } catch (error) {
    if (runId) {
      await prisma.agentRun
        .update({
          where: { id: runId },
          data: {
            status: "FAILED",
            error: errorMessage(error),
            finishedAt: new Date(),
            durationMs: Date.now() - startedAt,
          },
        })
        .catch(() => undefined);
    }
    throw error;
  }
}
