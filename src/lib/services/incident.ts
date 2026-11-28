/** Incident creation, editing and reporter-scoped reads. */

import type { Incident, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { computeContentHash, findDuplicateCandidates, type DuplicateCandidate } from "@/lib/dedup";
import { ensureReporter, getSession } from "@/lib/identity";
import { redactText, type RedactionContext } from "@/lib/export";
import { HARM_CATEGORIES } from "@/lib/taxonomy";
import type { ReportSubmissionInput, ReportUpdateInput } from "@/lib/validation";
import {
  auditIpHash,
  requestIp,
  writeAnalytics,
  writeAudit,
  writeEvent,
  type DbClient,
} from "./audit";
import { generateReferenceCode } from "./reference";
import { ServiceError, type ActorContext } from "./types";

const MAX_REFERENCE_ATTEMPTS = 4;

/** Preserve the taxonomy's psychological / tangible / other split on Harm rows. */
function harmTypeFor(category: string): string {
  return HARM_CATEGORIES.find((harm) => harm.value === category)?.type ?? "other";
}

function hasErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === code
  );
}

async function uniqueReferenceCode(db: DbClient): Promise<string> {
  for (let attempt = 0; attempt < MAX_REFERENCE_ATTEMPTS; attempt += 1) {
    const referenceCode = generateReferenceCode();
    const existing = await db.incident.findUnique({
      where: { referenceCode },
      select: { id: true },
    });
    if (!existing) return referenceCode;
  }
  throw new ServiceError("CONFLICT", "Unable to allocate a unique report reference.");
}

type SnapshotSource = {
  referenceCode: string;
  platformCategory: string;
  platformName: string | null;
  dateOfOccurrence: Date;
  classification: string;
  narrative: string;
  actorInvolvement: string;
  actorDescription: string | null;
  severityRating: number;
  isAnonymous: boolean;
  anonymizeRequested: boolean;
  concealmentStatus: string;
  harms: readonly {
    harmCategory: string;
    severityScore: number;
    duration: string;
    elaboration: string | null;
  }[];
};

/** A revision snapshot with reporter identifiers stripped when concealed. */
function buildSnapshot(source: SnapshotSource, reporter: RedactionContext): Record<string, unknown> {
  return {
    referenceCode: redactText(source.referenceCode, reporter),
    platformCategory: source.platformCategory,
    platformName: source.platformName,
    dateOfOccurrence: source.dateOfOccurrence.toISOString().slice(0, 10),
    classification: source.classification,
    narrative: redactText(source.narrative, reporter),
    actorInvolvement: source.actorInvolvement,
    actorDescription: redactText(source.actorDescription, reporter),
    severityRating: source.severityRating,
    isAnonymous: source.isAnonymous,
    anonymizeRequested: source.anonymizeRequested,
    concealmentStatus: source.concealmentStatus,
    harms: source.harms.map((harm) => ({
      harmCategory: harm.harmCategory,
      severityScore: harm.severityScore,
      duration: harm.duration,
      elaboration: redactText(harm.elaboration, reporter),
    })),
  };
}

/** Load the identity-bearing fields needed by redaction helpers. */
export async function redactionContextForIncident(incidentId: string): Promise<RedactionContext> {
  const incident = await prisma.incident.findUnique({
    where: { id: incidentId },
    select: {
      referenceCode: true,
      concealmentStatus: true,
      anonymizeRequested: true,
      reporter: {
        select: {
          alias: true,
          user: { select: { email: true, name: true, institution: true } },
        },
      },
    },
  });
  if (!incident) throw new ServiceError("NOT_FOUND", "Report not found.");
  return {
    referenceCode: incident.referenceCode,
    concealmentStatus: incident.concealmentStatus,
    anonymizeRequested: incident.anonymizeRequested,
    reporter: {
      alias: incident.reporter?.alias ?? null,
      email: incident.reporter?.user?.email ?? null,
      name: incident.reporter?.user?.name ?? null,
      institution: incident.reporter?.user?.institution ?? null,
    },
  };
}

export type CreateIncidentResult = {
  incident: Incident;
  duplicates: DuplicateCandidate[];
  /** Only present when the caller can display the token to its owner once. */
  reporterToken?: string;
};

/**
 * Submit a new report. Reporter resolution, duplicate detection and the
 * append-only history are all written here so no caller can skip them.
 */
export async function createIncident(input: ReportSubmissionInput): Promise<CreateIncidentResult> {
  const { identity, reporterToken } = await ensureReporter();
  const session = await getSession();
  const userId = session?.user?.id ?? null;
  const ip = await requestIp();
  const ipHash = auditIpHash(ip);
  const actor: ActorContext = { identityId: identity.id, userId, ip };

  let accountDetails: { email: string | null; name: string | null; institution: string | null } = {
    email: null,
    name: null,
    institution: null,
  };
  if (userId) {
    accountDetails = (await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true, institution: true },
    })) ?? accountDetails;
  }

  const contentHash = computeContentHash({
    classification: input.classification,
    platformCategory: input.platformCategory,
    dateOfOccurrence: input.dateOfOccurrence,
    narrative: input.narrative,
  });

  const duplicates = await findDuplicateCandidates(prisma, {
    classification: input.classification,
    platformCategory: input.platformCategory,
    dateOfOccurrence: input.dateOfOccurrence,
    narrative: input.narrative,
    contentHash,
    reporterId: identity.id,
  });

  const concealmentStatus = input.requestConcealment ? "REQUESTED" : "NONE";
  const occurrenceDate = new Date(`${input.dateOfOccurrence}T00:00:00.000Z`);

  let incident: Incident | undefined;
  let lastError: unknown;
  for (let attempt = 0; attempt < MAX_REFERENCE_ATTEMPTS; attempt += 1) {
    try {
      incident = await prisma.$transaction(async (tx) => {
        const referenceCode = await uniqueReferenceCode(tx);
        const created = await tx.incident.create({
          data: {
            referenceCode,
            reporterId: identity.id,
            accountOwnerId: userId,
            status: "SUBMITTED",
            moderationStatus: "UNMODERATED",
            concealmentStatus,
            platformCategory: input.platformCategory,
            platformName: input.platformName ?? null,
            dateOfOccurrence: occurrenceDate,
            classification: input.classification,
            narrative: input.narrative,
            actorInvolvement: input.actorInvolvement,
            actorDescription: input.actorDescription ?? null,
            severityRating: input.severityRating,
            evidenceKey: null,
            evidenceName: input.evidenceName ?? null,
            evidenceMime: input.evidenceMime ?? null,
            evidenceSize: input.evidenceSize ?? null,
            isAnonymous: input.isAnonymous,
            anonymizeRequested: input.anonymizeRequested,
            contentHash,
            fingerprintVersion: 1,
            duplicateCandidate: duplicates.length > 0,
          },
        });

        await tx.harm.createMany({
          data: input.harms.map((harm) => ({
            incidentId: created.id,
            harmCategory: harm.category,
            harmType: harmTypeFor(harm.category),
            severityScore: harm.severity,
            duration: harm.duration,
            elaboration: harm.elaboration ?? null,
          })),
        });

        if (duplicates.length > 0) {
          await tx.incidentDuplicate.createMany({
            data: duplicates.map((candidate) => ({
              canonicalId: candidate.incidentId,
              duplicateId: created.id,
              score: candidate.score,
              method: candidate.method,
              status: "candidate",
            })),
          });
        }

        const reporterContext: RedactionContext = {
          referenceCode: created.referenceCode,
          concealmentStatus: created.concealmentStatus,
          anonymizeRequested: created.anonymizeRequested,
          reporter: {
            alias: identity.alias,
            email: accountDetails.email,
            name: accountDetails.name,
            institution: accountDetails.institution,
          },
        };

        const snapshot = buildSnapshot(
          {
            referenceCode: created.referenceCode,
            platformCategory: created.platformCategory,
            platformName: created.platformName,
            dateOfOccurrence: created.dateOfOccurrence,
            classification: created.classification,
            narrative: created.narrative,
            actorInvolvement: created.actorInvolvement,
            actorDescription: created.actorDescription,
            severityRating: created.severityRating,
            isAnonymous: created.isAnonymous,
            anonymizeRequested: created.anonymizeRequested,
            concealmentStatus: created.concealmentStatus,
            harms: input.harms.map((harm) => ({
              harmCategory: harm.category,
              severityScore: harm.severity,
              duration: harm.duration,
              elaboration: harm.elaboration ?? null,
            })),
          },
          reporterContext,
        );

        await tx.incidentRevision.create({
          data: {
            incidentId: created.id,
            revisionNumber: 1,
            snapshot: snapshot as Prisma.InputJsonValue,
            changedFields: [] as Prisma.InputJsonValue,
            editorUserId: userId,
            editorReporterId: identity.id,
            reason: "Initial submission",
          },
        });

        await writeEvent(tx, {
          incidentId: created.id,
          eventType: "CREATED",
          actor,
          visibility: "REPORTER_VISIBLE",
          ipHash,
          metadata: { duplicateCount: duplicates.length, harmCount: input.harms.length },
        });

        if (concealmentStatus === "REQUESTED") {
          await writeEvent(tx, {
            incidentId: created.id,
            eventType: "CONCEALMENT_REQUESTED",
            actor,
            visibility: "REPORTER_VISIBLE",
            ipHash,
          });
        }

        await writeAudit(tx, {
          eventType: "INCIDENT_CREATED",
          actor,
          incidentId: created.id,
          ipHash,
          actionSummary: "Report submitted",
          after: { referenceCode: created.referenceCode, status: created.status },
        });

        await writeAnalytics(tx, {
          eventType: "REPORT_SUBMITTED",
          incidentId: created.id,
          reporterId: identity.id,
          payload: {
            classification: created.classification,
            platformCategory: created.platformCategory,
            severityRating: created.severityRating,
            harmCount: input.harms.length,
            duplicateCount: duplicates.length,
          },
        });

        return created;
      });
      break;
    } catch (error) {
      lastError = error;
      if (hasErrorCode(error, "P2002") && attempt < MAX_REFERENCE_ATTEMPTS - 1) continue;
      throw error;
    }
  }

  if (!incident) {
    throw lastError instanceof Error
      ? lastError
      : new ServiceError("CONFLICT", "Unable to create the report. Please try again.");
  }
  return { incident, duplicates, reporterToken };
}

function assertReporterOwnership(incident: Incident, actor: ActorContext): void {
  const ownsByIdentity = !!actor.identityId && incident.reporterId === actor.identityId;
  const ownsByAccount = !!actor.userId && incident.accountOwnerId === actor.userId;
  if (!ownsByIdentity && !ownsByAccount) {
    throw new ServiceError("FORBIDDEN", "You do not have access to this report.");
  }
}

/** Reporter-scoped read. Ownership is by pseudonymous identity OR user id. */
export async function getIncidentForReporter(referenceCode: string, actor: ActorContext) {
  const incident = await prisma.incident.findUnique({
    where: { referenceCode },
    include: {
      harms: true,
      reporter: { select: { alias: true, kind: true } },
    },
  });
  if (!incident) throw new ServiceError("NOT_FOUND", "Report not found.");
  assertReporterOwnership(incident, actor);
  return incident;
}

/** Admin/moderator read — deliberately does not go through ownership checks. */
export async function getIncidentForAdmin(referenceCode: string) {
  const incident = await prisma.incident.findUnique({
    where: { referenceCode },
    include: {
      harms: true,
      reporter: { select: { publicId: true, alias: true, kind: true } },
    },
  });
  if (!incident) throw new ServiceError("NOT_FOUND", "Report not found.");
  return incident;
}

export type ReporterIncidentSummary = {
  referenceCode: string;
  status: Incident["status"];
  concealmentStatus: Incident["concealmentStatus"];
  classification: string;
  platformCategory: string;
  severityRating: number;
  duplicateCandidate: boolean;
  createdAt: Date;
  updatedAt: Date;
};

/** Minimal, non-sensitive list used by the reporter dashboard and GET /api/incidents. */
export async function listReporterIncidents(
  actor: ActorContext,
): Promise<ReporterIncidentSummary[]> {
  const clauses: Prisma.IncidentWhereInput[] = [];
  if (actor.identityId) clauses.push({ reporterId: actor.identityId });
  if (actor.userId) clauses.push({ accountOwnerId: actor.userId });
  if (clauses.length === 0) return [];

  return prisma.incident.findMany({
    where: { OR: clauses },
    select: {
      referenceCode: true,
      status: true,
      concealmentStatus: true,
      classification: true,
      platformCategory: true,
      severityRating: true,
      duplicateCandidate: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export type UpdateIncidentArgs = {
  incidentId: string;
  changes: ReportUpdateInput;
  actor: ActorContext;
  reason?: string;
};

/** Record an edit as a new immutable revision plus an EDITED event. */
export async function updateIncident({
  incidentId,
  changes,
  actor,
  reason,
}: UpdateIncidentArgs): Promise<Incident> {
  const existing = await prisma.incident.findUnique({
    where: { id: incidentId },
    include: { harms: true },
  });
  if (!existing) throw new ServiceError("NOT_FOUND", "Report not found.");
  assertReporterOwnership(existing, actor);

  const changedFields: string[] = [];
  const data: Prisma.IncidentUpdateInput = {};
  if (changes.platformCategory !== undefined && changes.platformCategory !== existing.platformCategory) {
    data.platformCategory = changes.platformCategory;
    changedFields.push("platformCategory");
  }
  if (changes.platformName !== undefined && changes.platformName !== existing.platformName) {
    data.platformName = changes.platformName;
    changedFields.push("platformName");
  }
  if (changes.dateOfOccurrence !== undefined) {
    const nextDate = new Date(`${changes.dateOfOccurrence}T00:00:00.000Z`);
    if (nextDate.getTime() !== existing.dateOfOccurrence.getTime()) {
      data.dateOfOccurrence = nextDate;
      changedFields.push("dateOfOccurrence");
    }
  }
  if (changes.classification !== undefined && changes.classification !== existing.classification) {
    data.classification = changes.classification;
    changedFields.push("classification");
  }
  if (changes.narrative !== undefined && changes.narrative !== existing.narrative) {
    data.narrative = changes.narrative;
    changedFields.push("narrative");
  }
  if (changes.actorInvolvement !== undefined && changes.actorInvolvement !== existing.actorInvolvement) {
    data.actorInvolvement = changes.actorInvolvement;
    changedFields.push("actorInvolvement");
  }
  if (changes.actorDescription !== undefined && changes.actorDescription !== existing.actorDescription) {
    data.actorDescription = changes.actorDescription;
    changedFields.push("actorDescription");
  }
  if (changes.severityRating !== undefined && changes.severityRating !== existing.severityRating) {
    data.severityRating = changes.severityRating;
    changedFields.push("severityRating");
  }
  if (changes.anonymizeRequested !== undefined && changes.anonymizeRequested !== existing.anonymizeRequested) {
    data.anonymizeRequested = changes.anonymizeRequested;
    changedFields.push("anonymizeRequested");
  }
  if (
    changes.requestConcealment !== undefined &&
    changes.requestConcealment &&
    existing.concealmentStatus === "NONE"
  ) {
    data.concealmentStatus = "REQUESTED";
    changedFields.push("concealmentStatus");
  }
  if (changes.harms !== undefined) {
    const nextHarms = changes.harms.map((harm) => ({
      harmCategory: harm.category,
      harmType: harmTypeFor(harm.category),
      severityScore: harm.severity,
      duration: harm.duration,
      elaboration: harm.elaboration ?? null,
    }));
    const current = existing.harms.map((harm) => ({
      harmCategory: harm.harmCategory,
      harmType: harm.harmType,
      severityScore: harm.severityScore,
      duration: harm.duration,
      elaboration: harm.elaboration,
    }));
    if (JSON.stringify(nextHarms) !== JSON.stringify(current)) {
      changedFields.push("harms");
    }
  }

  if (changedFields.length === 0) return existing;

  const ip = actor.ip ?? (await requestIp());
  const ipHash = auditIpHash(ip);
  const reporterContext = await redactionContextForIncident(existing.id);

  return prisma.$transaction(async (tx) => {
    if (changedFields.includes("harms") && changes.harms) {
      await tx.harm.deleteMany({ where: { incidentId: existing.id } });
      await tx.harm.createMany({
        data: changes.harms.map((harm) => ({
          incidentId: existing.id,
          harmCategory: harm.category,
          harmType: harmTypeFor(harm.category),
          severityScore: harm.severity,
          duration: harm.duration,
          elaboration: harm.elaboration ?? null,
        })),
      });
    }

    const updated = await tx.incident.update({ where: { id: existing.id }, data });
    const harms = changes.harms
      ? changes.harms.map((harm) => ({
          harmCategory: harm.category,
          severityScore: harm.severity,
          duration: harm.duration,
          elaboration: harm.elaboration ?? null,
        }))
      : existing.harms.map((harm) => ({
          harmCategory: harm.harmCategory,
          severityScore: harm.severityScore,
          duration: harm.duration,
          elaboration: harm.elaboration,
        }));

    const snapshot = buildSnapshot(
      {
        referenceCode: updated.referenceCode,
        platformCategory: updated.platformCategory,
        platformName: updated.platformName,
        dateOfOccurrence: updated.dateOfOccurrence,
        classification: updated.classification,
        narrative: updated.narrative,
        actorInvolvement: updated.actorInvolvement,
        actorDescription: updated.actorDescription,
        severityRating: updated.severityRating,
        isAnonymous: updated.isAnonymous,
        anonymizeRequested: updated.anonymizeRequested,
        concealmentStatus: updated.concealmentStatus,
        harms,
      },
      { ...reporterContext, referenceCode: updated.referenceCode, concealmentStatus: updated.concealmentStatus, anonymizeRequested: updated.anonymizeRequested },
    );

    const lastRevision = await tx.incidentRevision.findFirst({
      where: { incidentId: existing.id },
      orderBy: { revisionNumber: "desc" },
      select: { revisionNumber: true },
    });

    await tx.incidentRevision.create({
      data: {
        incidentId: existing.id,
        revisionNumber: (lastRevision?.revisionNumber ?? 0) + 1,
        snapshot: snapshot as Prisma.InputJsonValue,
        changedFields: changedFields as Prisma.InputJsonValue,
        editorUserId: actor.userId ?? null,
        editorReporterId: actor.identityId ?? null,
        reason: reason ?? "Reporter edit",
      },
    });

    await writeEvent(tx, {
      incidentId: existing.id,
      eventType: "EDITED",
      actor,
      visibility: "REPORTER_VISIBLE",
      ipHash,
      metadata: { changedFields },
      reason,
    });

    if (changedFields.includes("concealmentStatus")) {
      await writeEvent(tx, {
        incidentId: existing.id,
        eventType: "CONCEALMENT_REQUESTED",
        actor,
        visibility: "REPORTER_VISIBLE",
        ipHash,
      });
    }

    await writeAudit(tx, {
      eventType: "INCIDENT_UPDATED",
      actor,
      incidentId: existing.id,
      ipHash,
      actionSummary: "Report edited",
      before: { changedFields },
      after: { revisionNumber: (lastRevision?.revisionNumber ?? 0) + 1 },
    });

    return updated;
  });
}

/** Right-to-erasure: audit the deletion, then remove the incident and children. */
export async function deleteIncident(referenceCode: string, actor: ActorContext): Promise<void> {
  const incident = await prisma.incident.findUnique({
    where: { referenceCode },
    select: { id: true, reporterId: true, accountOwnerId: true },
  });
  if (!incident) throw new ServiceError("NOT_FOUND", "Report not found.");
  assertReporterOwnership(incident as Incident, actor);

  const ip = actor.ip ?? (await requestIp());
  const ipHash = auditIpHash(ip);
  await prisma.$transaction(async (tx) => {
    await writeAudit(tx, {
      eventType: "INCIDENT_DELETED",
      actor,
      incidentId: incident.id,
      ipHash,
      actionSummary: "Report deleted by reporter",
    });
    await tx.incident.delete({ where: { id: incident.id } });
  });
}

/** Reporter-initiated concealment request (never grants it itself). */
export async function requestConcealment(referenceCode: string, actor: ActorContext): Promise<Incident> {
  const incident = await prisma.incident.findUnique({
    where: { referenceCode },
    select: { id: true, reporterId: true, accountOwnerId: true, concealmentStatus: true },
  });
  if (!incident) throw new ServiceError("NOT_FOUND", "Report not found.");
  assertReporterOwnership(incident as Incident, actor);
  if (incident.concealmentStatus === "GRANTED") {
    throw new ServiceError("CONFLICT", "Concealment is already active.");
  }

  const ip = actor.ip ?? (await requestIp());
  const ipHash = auditIpHash(ip);
  return prisma.$transaction(async (tx) => {
    const updated = await tx.incident.update({
      where: { id: incident.id },
      data: { concealmentStatus: "REQUESTED", anonymizeRequested: true },
    });
    await writeEvent(tx, {
      incidentId: incident.id,
      eventType: "CONCEALMENT_REQUESTED",
      actor,
      visibility: "REPORTER_VISIBLE",
      ipHash,
      fromValue: incident.concealmentStatus,
      toValue: "REQUESTED",
    });
    await writeAudit(tx, {
      eventType: "CONCEALMENT_CHANGED",
      actor,
      incidentId: incident.id,
      ipHash,
      actionSummary: "Concealment requested by reporter",
      before: { concealmentStatus: incident.concealmentStatus },
      after: { concealmentStatus: "REQUESTED" },
    });
    return updated;
  });
}
