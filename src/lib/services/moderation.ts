/** Human moderation operations. Every operation is append-only. */

import type {
  CaseRelation,
  DecisionType,
  EventVisibility,
  FlagStatus,
  FlagType,
  Incident,
  ModerationStatus,
  Prisma,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { redactText } from "@/lib/export";
import { auditIpHash, requestIp, writeAudit, writeEvent, type DbClient } from "./audit";
import { redactionContextForIncident } from "./incident";
import { generateCaseCode } from "./reference";
import { ServiceError, type ActorContext } from "./types";

/** Reporter-side concealment requests live here too, but never grant themselves. */
export { requestConcealment } from "./incident";

type StaffDecision = "GRANTED" | "DENIED" | "REVOKED";

function isStaff(actor: ActorContext): boolean {
  return actor.role === "ADMIN" || actor.role === "MODERATOR";
}

function assertStaff(actor: ActorContext): void {
  if (!isStaff(actor)) throw new ServiceError("FORBIDDEN", "Moderator or admin access required.");
}

function assertReporterOwnership(
  incident: Pick<Incident, "reporterId" | "accountOwnerId">,
  actor: ActorContext,
): void {
  const ownsByIdentity = !!actor.identityId && incident.reporterId === actor.identityId;
  const ownsByAccount = !!actor.userId && incident.accountOwnerId === actor.userId;
  if (!ownsByIdentity && !ownsByAccount) {
    throw new ServiceError("FORBIDDEN", "You do not have access to this report.");
  }
}

async function loadIncident(incidentId: string) {
  const incident = await prisma.incident.findUnique({
    where: { id: incidentId },
    select: {
      id: true,
      reporterId: true,
      accountOwnerId: true,
      concealmentStatus: true,
      status: true,
      assignedToId: true,
    },
  });
  if (!incident) throw new ServiceError("NOT_FOUND", "Report not found.");
  return incident;
}

/** Active decisions of a type are closed and pointed at their replacement. */
async function supersedeActiveDecisions(
  db: DbClient,
  incidentId: string,
  decisionType: DecisionType,
  newDecisionId: string,
): Promise<void> {
  await db.reviewDecision.updateMany({
    where: { incidentId, decisionType, isActive: true, id: { not: newDecisionId } },
    data: { isActive: false, supersededById: newDecisionId },
  });
}

async function redactStaffText(incidentId: string, text?: string): Promise<string | null> {
  if (!text) return null;
  return redactText(text, await redactionContextForIncident(incidentId));
}

async function recordDecision(db: DbClient, input: {
  incidentId: string;
  decisionType: DecisionType;
  decision: string;
  actor: ActorContext;
  rationale?: string;
}): Promise<string> {
  const created = await db.reviewDecision.create({
    data: {
      incidentId: input.incidentId,
      decisionType: input.decisionType,
      decision: input.decision,
      rationale: await redactStaffText(input.incidentId, input.rationale),
      decidedById: input.actor.userId ?? null,
      isActive: true,
    },
    select: { id: true },
  });
  await supersedeActiveDecisions(db, input.incidentId, input.decisionType, created.id);
  return created.id;
}

const CONCEALMENT_EVENT = {
  GRANTED: "CONCEALMENT_GRANTED",
  DENIED: "CONCEALMENT_DENIED",
  REVOKED: "CONCEALMENT_REVOKED",
} as const;

export type SetConcealmentArgs = {
  incidentId: string;
  decision: StaffDecision;
  rationale?: string;
  actor: ActorContext;
};

/**
 * Staff-only concealment decision. DENIED (the request was refused) and
 * REVOKED (a previously granted concealment was withdrawn) are distinct
 * states and distinct audit events.
 */
export async function setConcealment({
  incidentId,
  decision,
  rationale,
  actor,
}: SetConcealmentArgs): Promise<Incident> {
  assertStaff(actor);
  const incident = await loadIncident(incidentId);
  const ipHash = auditIpHash(actor.ip ?? (await requestIp()));

  // Enforce the lifecycle server-side; UI button gating is not an authz boundary.
  const allowedFrom: Record<StaffDecision, readonly string[]> = {
    GRANTED: ["REQUESTED", "NONE"],
    DENIED: ["REQUESTED"],
    REVOKED: ["GRANTED"],
  };
  if (!allowedFrom[decision].includes(incident.concealmentStatus)) {
    throw new ServiceError(
      "CONFLICT",
      `Cannot ${decision.toLowerCase()} concealment from ${incident.concealmentStatus.toLowerCase()}.`,
    );
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.incident.update({
      where: { id: incidentId },
      data: { concealmentStatus: decision },
    });
    await writeEvent(tx, {
      incidentId,
      eventType: CONCEALMENT_EVENT[decision],
      actor,
      fromValue: incident.concealmentStatus,
      toValue: decision,
      reason: rationale,
      visibility: "BOTH",
      ipHash,
    });
    await recordDecision(tx, {
      incidentId,
      decisionType: "CONCEALMENT",
      decision,
      actor,
      rationale,
    });
    await writeAudit(tx, {
      eventType: "CONCEALMENT_CHANGED",
      actor,
      incidentId,
      ipHash,
      actionSummary: `Concealment ${decision.toLowerCase()}`,
      before: { concealmentStatus: incident.concealmentStatus },
      after: { concealmentStatus: decision },
    });
    return updated;
  });
}

export type SetStatusArgs = {
  incidentId: string;
  status: Incident["status"];
  rationale?: string;
  actor: ActorContext;
};

export async function setStatus({ incidentId, status, rationale, actor }: SetStatusArgs): Promise<Incident> {
  assertStaff(actor);
  const incident = await loadIncident(incidentId);
  const ipHash = auditIpHash(actor.ip ?? (await requestIp()));

  return prisma.$transaction(async (tx) => {
    const updated = await tx.incident.update({ where: { id: incidentId }, data: { status } });
    await writeEvent(tx, {
      incidentId,
      eventType: "STATUS_CHANGED",
      actor,
      fromValue: incident.status,
      toValue: status,
      reason: rationale,
      visibility: "BOTH",
      ipHash,
    });
    await recordDecision(tx, {
      incidentId,
      decisionType: "STATUS",
      decision: status,
      actor,
      rationale,
    });
    return updated;
  });
}

export type SetModerationStatusArgs = {
  incidentId: string;
  status: ModerationStatus;
  rationale?: string;
  actor: ActorContext;
};

/** Triage status is staff-only and is recorded as its own decision type. */
export async function setModerationStatus({
  incidentId,
  status,
  rationale,
  actor,
}: SetModerationStatusArgs): Promise<Incident> {
  assertStaff(actor);
  await loadIncident(incidentId);
  const previous = await prisma.incident.findUnique({
    where: { id: incidentId },
    select: { moderationStatus: true },
  });
  const ipHash = auditIpHash(actor.ip ?? (await requestIp()));

  return prisma.$transaction(async (tx) => {
    const updated = await tx.incident.update({
      where: { id: incidentId },
      data: { moderationStatus: status },
    });
    await writeEvent(tx, {
      incidentId,
      eventType: "STATUS_CHANGED",
      actor,
      fromValue: previous?.moderationStatus ?? null,
      toValue: status,
      reason: rationale,
      visibility: "INTERNAL",
      ipHash,
      metadata: { field: "moderationStatus" },
    });
    await recordDecision(tx, {
      incidentId,
      decisionType: "MODERATION",
      decision: status,
      actor,
      rationale,
    });
    return updated;
  });
}

export type AssignArgs = {
  incidentId: string;
  assigneeId: string | null;
  actor: ActorContext;
};

export async function assign({ incidentId, assigneeId, actor }: AssignArgs): Promise<Incident> {
  assertStaff(actor);
  const incident = await loadIncident(incidentId);
  const ipHash = auditIpHash(actor.ip ?? (await requestIp()));

  return prisma.$transaction(async (tx) => {
    const updated = await tx.incident.update({
      where: { id: incidentId },
      data: { assignedToId: assigneeId, assignedAt: assigneeId ? new Date() : null },
    });
    await writeEvent(tx, {
      incidentId,
      eventType: "ASSIGNED",
      actor,
      fromValue: incident.assignedToId,
      toValue: assigneeId,
      visibility: "INTERNAL",
      ipHash,
    });
    await recordDecision(tx, {
      incidentId,
      decisionType: "ASSIGNMENT",
      decision: assigneeId ?? "UNASSIGNED",
      actor,
    });
    return updated;
  });
}

export type AddNoteArgs = {
  incidentId: string;
  body: string;
  visibility?: EventVisibility;
  actor: ActorContext;
};

/**
 * Notes are stored redacted: if concealment applies, reporter identifiers in
 * the body are destroyed before the row is written, so a later export cannot
 * leak them.
 */
export async function addNote({ incidentId, body, visibility, actor }: AddNoteArgs) {
  assertStaff(actor);
  const context = await redactionContextForIncident(incidentId);
  const redactedBody = redactText(body, context);
  const ipHash = auditIpHash(actor.ip ?? (await requestIp()));

  return prisma.$transaction(async (tx) => {
    const note = await tx.incidentNote.create({
      data: {
        incidentId,
        authorUserId: actor.userId ?? null,
        body: redactedBody,
        visibility: visibility ?? "INTERNAL",
        isRedacted: redactedBody !== body,
      },
    });
    await writeEvent(tx, {
      incidentId,
      eventType: "NOTE_ADDED",
      actor,
      visibility: visibility ?? "INTERNAL",
      ipHash,
      metadata: { noteId: note.id, isRedacted: note.isRedacted },
    });
    return note;
  });
}

export type AddFlagArgs = {
  incidentId: string;
  flagType: FlagType;
  reason?: string;
  riskLevel?: number;
  source?: "manual" | "rule" | "agent";
  actor: ActorContext;
};

/** Flags may be raised by staff or by the reporter who owns the incident. */
export async function addFlag({
  incidentId,
  flagType,
  reason,
  riskLevel,
  source,
  actor,
}: AddFlagArgs) {
  const incident = await loadIncident(incidentId);
  if (!isStaff(actor)) assertReporterOwnership(incident, actor);
  const ipHash = auditIpHash(actor.ip ?? (await requestIp()));

  return prisma.$transaction(async (tx) => {
    const flag = await tx.incidentFlag.create({
      data: {
        incidentId,
        flagType,
        reason: await redactStaffText(incidentId, reason),
        riskLevel: riskLevel ?? 0,
        source: source ?? "manual",
        status: "OPEN",
        reporterId: isStaff(actor) ? null : (actor.identityId ?? null),
      },
    });
    await writeEvent(tx, {
      incidentId,
      eventType: "FLAGGED",
      actor,
      visibility: "INTERNAL",
      ipHash,
      metadata: { flagId: flag.id, flagType },
    });
    await recordDecision(tx, {
      incidentId,
      decisionType: "MODERATION",
      decision: `FLAG:${flagType}`,
      actor,
      rationale: reason,
    });
    await writeAudit(tx, {
      eventType: isStaff(actor) ? "ADMIN_ACTION" : "INCIDENT_UPDATED",
      actor,
      incidentId,
      ipHash,
      actionSummary: `Flag added: ${flagType}`,
    });
    return flag;
  });
}

export type ResolveFlagArgs = {
  flagId: string;
  status: Extract<FlagStatus, "RESOLVED" | "DISMISSED">;
  resolutionNotes?: string;
  actor: ActorContext;
};

export async function resolveFlag({ flagId, status, resolutionNotes, actor }: ResolveFlagArgs) {
  assertStaff(actor);
  const flag = await prisma.incidentFlag.findUnique({ where: { id: flagId } });
  if (!flag) throw new ServiceError("NOT_FOUND", "Flag not found.");
  const ipHash = auditIpHash(actor.ip ?? (await requestIp()));

  return prisma.$transaction(async (tx) => {
    const updated = await tx.incidentFlag.update({
      where: { id: flagId },
      data: {
        status,
        resolutionNotes: await redactStaffText(flag.incidentId, resolutionNotes),
        handledById: actor.userId ?? null,
        resolvedAt: new Date(),
      },
    });
    await writeEvent(tx, {
      incidentId: flag.incidentId,
      eventType: "FLAGGED",
      actor,
      fromValue: flag.status,
      toValue: status,
      visibility: "INTERNAL",
      ipHash,
      metadata: { flagId, flagType: flag.flagType, resolution: status },
    });
    await recordDecision(tx, {
      incidentId: flag.incidentId,
      decisionType: "MODERATION",
      decision: `FLAG_RESOLVED:${status}`,
      actor,
      rationale: resolutionNotes,
    });
    return updated;
  });
}

export type AddTagArgs = {
  incidentId: string;
  tagSlug: string;
  label?: string;
  actor: ActorContext;
};

export async function addTag({ incidentId, tagSlug, label, actor }: AddTagArgs) {
  assertStaff(actor);
  await loadIncident(incidentId);
  const ipHash = auditIpHash(actor.ip ?? (await requestIp()));
  const slug = tagSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
  if (!slug) throw new ServiceError("VALIDATION", "A tag slug is required.");

  return prisma.$transaction(async (tx) => {
    const tag = await tx.tag.upsert({
      where: { slug },
      create: { slug, label: label ?? slug, category: "topic", isInternal: true },
      update: {},
    });
    const link = await tx.incidentTag.upsert({
      where: { incidentId_tagId: { incidentId, tagId: tag.id } },
      create: { incidentId, tagId: tag.id },
      update: {},
    });
    // EventType has no TAG_ADDED member; NOTE_ADDED with a tag marker is the
    // closest append-only record and keeps the audit trail complete.
    await writeEvent(tx, {
      incidentId,
      eventType: "NOTE_ADDED",
      actor,
      visibility: "INTERNAL",
      ipHash,
      metadata: { tagSlug: slug, action: "tag_added" },
    });
    return link;
  });
}

export type CreateCaseArgs = {
  summary?: string;
  incidentIds?: readonly string[];
  actor: ActorContext;
};

export async function createCase({ summary, incidentIds, actor }: CreateCaseArgs) {
  assertStaff(actor);
  const ipHash = auditIpHash(actor.ip ?? (await requestIp()));
  const ids = [...new Set(incidentIds ?? [])];

  return prisma.$transaction(async (tx) => {
    const created = await tx.incidentCase.create({
      data: {
        caseCode: generateCaseCode(),
        summary: summary ?? null,
        status: "OPEN",
        leadId: actor.userId ?? null,
      },
    });

    for (const incidentId of ids) {
      await tx.incidentCaseLink.create({
        data: { incidentId, caseId: created.id, relation: "MEMBER", createdById: actor.userId ?? null },
      });
      await tx.incident.update({ where: { id: incidentId }, data: { caseId: created.id } });
      await writeEvent(tx, {
        incidentId,
        eventType: "MERGED",
        actor,
        visibility: "INTERNAL",
        ipHash,
        toValue: created.caseCode,
        metadata: { caseId: created.id, action: "case_created" },
      });
      await recordDecision(tx, {
        incidentId,
        decisionType: "MERGE",
        decision: created.caseCode,
        actor,
      });
    }

    await writeAudit(tx, {
      eventType: "ADMIN_ACTION",
      actor,
      ipHash,
      actionSummary: "Case created",
      after: { caseCode: created.caseCode, linkedIncidents: ids.length },
    });
    return created;
  });
}

export type LinkIncidentArgs = {
  incidentId: string;
  caseId: string;
  relation?: CaseRelation;
  confidence?: number;
  actor: ActorContext;
};

export async function linkIncident({
  incidentId,
  caseId,
  relation,
  confidence,
  actor,
}: LinkIncidentArgs) {
  assertStaff(actor);
  await loadIncident(incidentId);
  const targetCase = await prisma.incidentCase.findUnique({ where: { id: caseId } });
  if (!targetCase) throw new ServiceError("NOT_FOUND", "Case not found.");
  const ipHash = auditIpHash(actor.ip ?? (await requestIp()));

  return prisma.$transaction(async (tx) => {
    const link = await tx.incidentCaseLink.create({
      data: {
        incidentId,
        caseId,
        relation: relation ?? "RELATED_TO",
        confidence: confidence ?? 1,
        createdById: actor.userId ?? null,
      },
    });
    await tx.incident.update({ where: { id: incidentId }, data: { caseId } });
    await writeEvent(tx, {
      incidentId,
      eventType: "MERGED",
      actor,
      visibility: "INTERNAL",
      ipHash,
      toValue: targetCase.caseCode,
      metadata: { caseId, relation: relation ?? "RELATED_TO" },
    });
    await recordDecision(tx, {
      incidentId,
      decisionType: "MERGE",
      decision: targetCase.caseCode,
      actor,
    });
    return link;
  });
}

/** Re-exported for callers that only need the JSON shape. */
export type ModerationJson = Prisma.InputJsonValue;
