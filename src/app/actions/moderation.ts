"use server";

import { revalidatePath } from "next/cache";
import type {
  CaseRelation,
  FlagStatus,
  FlagType,
  HumanReviewStatus,
  ModerationStatus,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { currentActor, requireStaff } from "@/lib/services/actor";
import { auditIpHash } from "@/lib/services/audit";
import {
  addFlag as addFlagService,
  addNote as addNoteService,
  addTag,
  assign,
  createCase,
  linkIncident,
  resolveFlag as resolveFlagService,
  setConcealment as setConcealmentService,
  setModerationStatus,
  setStatus as setStatusService,
} from "@/lib/services/moderation";
import { errorMessage, ServiceError, type ActionResult, type ActorContext } from "@/lib/services/types";

type EmptyResult = ActionResult;

function text(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

async function adminContext(route: string): Promise<ActorContext> {
  const actor = requireStaff(await currentActor());
  const limit = checkRateLimit({ route, userId: actor.userId, ip: actor.ip, max: 60 });
  if (!limit.allowed) {
    throw new ServiceError("RATE_LIMITED", `Too many actions. Try again in ${limit.retryAfter} seconds.`);
  }
  return actor;
}

async function runAdminAction<T extends Record<string, unknown>>(
  route: string,
  fn: (actor: ActorContext) => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const actor = await adminContext(route);
    const data = await fn(actor);
    return { ok: true, ...data };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

/** Wrappers for `<form action={...}>`: React expects void or Promise<void>. */
async function asFormAction(
  formData: FormData,
  typed: (formData: FormData) => Promise<ActionResult>,
): Promise<void> {
  const result = await typed(formData);
  if (!result.ok) console.error("Moderation action failed:", result.error);
}

async function incidentIdOf(formData: FormData): Promise<string> {
  const direct = text(formData, "incidentId");
  if (direct) return direct;
  const reference = text(formData, "reference") ?? text(formData, "referenceCode");
  if (reference) {
    const found = await prisma.incident.findUnique({
      where: { referenceCode: reference },
      select: { id: true },
    });
    if (found) return found.id;
  }
  throw new ServiceError("VALIDATION", "An incident id or reference is required.");
}

function optionalEnum<T extends string>(
  value: string | undefined,
  allowed: ReadonlySet<string>,
  label: string,
): T | undefined {
  if (value === undefined) return undefined;
  if (!allowed.has(value)) throw new ServiceError("VALIDATION", `Invalid ${label}.`);
  return value as T;
}

const STATUSES = new Set(["DRAFT", "SUBMITTED", "UNDER_REVIEW", "RESOLVED", "CLOSED"]);
const MODERATION_STATUSES = new Set(["UNMODERATED", "PENDING", "APPROVED", "REJECTED", "ESCALATED"]);
const CONCEALMENT_DECISIONS = new Set(["GRANTED", "DENIED", "REVOKED"]);
const FLAG_TYPES = new Set(["SPAM", "DUPLICATE", "FALSE_REPORT", "DISTRESS", "UNSAFE_DISCLOSURE", "NEEDS_REVIEW", "OTHER"]);
const FLAG_RESOLUTIONS = new Set(["RESOLVED", "DISMISSED"]);
const CASE_RELATIONS = new Set(["MEMBER", "DUPLICATE_OF", "RELATED_TO"]);
const HUMAN_REVIEWS = new Set(["PENDING", "APPROVED", "REJECTED", "OVERRIDDEN"]);

function revalidateIncident(id: string): void {
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  revalidatePath(`/incidents/${id}`);
}

/* ---------------------------- typed actions ------------------------------- */

async function applyConcealment(
  formData: FormData,
  decision: "GRANTED" | "DENIED" | "REVOKED",
): Promise<EmptyResult> {
  return runAdminAction(`moderation:concealment:${decision}`, async (actor) => {
    const incidentId = await incidentIdOf(formData);
    await setConcealmentService({
      incidentId,
      decision,
      rationale: text(formData, "rationale"),
      actor,
    });
    revalidateIncident(incidentId);
    return {};
  });
}

export async function grantConcealment(formData: FormData): Promise<EmptyResult> {
  return applyConcealment(formData, "GRANTED");
}

export async function denyConcealment(formData: FormData): Promise<EmptyResult> {
  return applyConcealment(formData, "DENIED");
}

export async function revokeConcealment(formData: FormData): Promise<EmptyResult> {
  return applyConcealment(formData, "REVOKED");
}

export async function setIncidentStatus(formData: FormData): Promise<EmptyResult> {
  return runAdminAction("moderation:status", async (actor) => {
    const incidentId = await incidentIdOf(formData);
    const status = optionalEnum<"DRAFT" | "SUBMITTED" | "UNDER_REVIEW" | "RESOLVED" | "CLOSED">(
      text(formData, "status"),
      STATUSES,
      "status",
    );
    if (!status) throw new ServiceError("VALIDATION", "A status is required.");
    await setStatusService({ incidentId, status, rationale: text(formData, "rationale"), actor });
    revalidateIncident(incidentId);
    return {};
  });
}

export async function updateModerationStatus(formData: FormData): Promise<EmptyResult> {
  return runAdminAction("moderation:moderation-status", async (actor) => {
    const incidentId = await incidentIdOf(formData);
    const status = optionalEnum<ModerationStatus>(
      text(formData, "moderationStatus") ?? text(formData, "status"),
      MODERATION_STATUSES,
      "moderation status",
    );
    if (!status) throw new ServiceError("VALIDATION", "A moderation status is required.");
    await setModerationStatus({ incidentId, status, rationale: text(formData, "rationale"), actor });
    revalidateIncident(incidentId);
    return {};
  });
}

async function applyAssign(formData: FormData): Promise<EmptyResult> {
  return runAdminAction("moderation:assign", async (actor) => {
    const incidentId = await incidentIdOf(formData);
    const raw = text(formData, "assigneeId");
    const assigneeId = raw === "none" || raw === "unassigned" ? null : (raw ?? null);
    await assign({ incidentId, assigneeId, actor });
    revalidateIncident(incidentId);
    return {};
  });
}

async function applyNote(formData: FormData): Promise<EmptyResult> {
  return runAdminAction("moderation:note", async (actor) => {
    const incidentId = await incidentIdOf(formData);
    const body = text(formData, "body");
    if (!body) throw new ServiceError("VALIDATION", "A note body is required.");
    const visibilityRaw = text(formData, "visibility");
    const visibility = visibilityRaw === "REPORTER_VISIBLE" || visibilityRaw === "BOTH"
      ? visibilityRaw
      : "INTERNAL";
    const note = await addNoteService({ incidentId, body, visibility, actor });

    const runId = text(formData, "runId");
    const humanReviewRaw = text(formData, "humanReview");
    if (runId && humanReviewRaw) {
      const humanReview = optionalEnum<HumanReviewStatus>(
        humanReviewRaw,
        HUMAN_REVIEWS,
        "human review status",
      );
      if (!humanReview) throw new ServiceError("VALIDATION", "Invalid human review status.");
      await prisma.$transaction(async (tx) => {
        await tx.agentRun.update({
          where: { id: runId, incidentId },
          data: {
            humanReview,
            reviewedById: actor.userId ?? null,
            reviewedAt: new Date(),
            reviewNotes: note.body,
          },
        });
        await tx.auditLog.create({
          data: {
            eventType: "AGENT_VERDICT_OVERRIDE",
            incidentId,
            actorUserId: actor.userId ?? null,
            ipHash: auditIpHash(actor.ip ?? null),
            actionSummary: `Human review: ${humanReview}`,
            after: { runId, humanReview },
          },
        });
      });
    }

    revalidateIncident(incidentId);
    return {};
  });
}

async function applyFlag(formData: FormData): Promise<EmptyResult> {
  return runAdminAction("moderation:flag", async (actor) => {
    const incidentId = await incidentIdOf(formData);
    const flagType = optionalEnum<FlagType>(text(formData, "flagType"), FLAG_TYPES, "flag type");
    if (!flagType) throw new ServiceError("VALIDATION", "A flag type is required.");
    const riskRaw = text(formData, "riskLevel");
    const parsedRisk = riskRaw === undefined ? undefined : Number.parseInt(riskRaw, 10);
    const riskLevel =
      parsedRisk !== undefined && Number.isFinite(parsedRisk)
        ? Math.min(100, Math.max(0, parsedRisk))
        : undefined;
    await addFlagService({
      incidentId,
      flagType,
      reason: text(formData, "reason"),
      riskLevel,
      source: "manual",
      actor,
    });
    revalidateIncident(incidentId);
    return {};
  });
}

async function applyResolveFlag(formData: FormData): Promise<EmptyResult> {
  return runAdminAction("moderation:resolve-flag", async (actor) => {
    const flagId = text(formData, "flagId");
    if (!flagId) throw new ServiceError("VALIDATION", "A flag id is required.");
    const status = optionalEnum<Extract<FlagStatus, "RESOLVED" | "DISMISSED">>(
      text(formData, "status") ?? "RESOLVED",
      FLAG_RESOLUTIONS,
      "flag resolution",
    );
    if (!status) throw new ServiceError("VALIDATION", "A resolution status is required.");
    const updated = await resolveFlagService({
      flagId,
      status,
      resolutionNotes: text(formData, "resolutionNotes"),
      actor,
    });
    revalidateIncident(updated.incidentId);
    return {};
  });
}

export async function flagIncident(formData: FormData): Promise<EmptyResult> {
  return applyFlag(formData);
}

export async function addModeratorNote(formData: FormData): Promise<EmptyResult> {
  return applyNote(formData);
}

export async function resolveIncidentFlag(formData: FormData): Promise<EmptyResult> {
  return applyResolveFlag(formData);
}

export async function tagIncident(formData: FormData): Promise<EmptyResult> {
  return runAdminAction("moderation:tag", async (actor) => {
    const incidentId = await incidentIdOf(formData);
    const tagSlug = text(formData, "tagSlug");
    if (!tagSlug) throw new ServiceError("VALIDATION", "A tag slug is required.");
    await addTag({ incidentId, tagSlug, label: text(formData, "label"), actor });
    revalidateIncident(incidentId);
    return {};
  });
}

export async function openCase(formData: FormData): Promise<ActionResult<{ caseCode: string }>> {
  return runAdminAction("moderation:case", async (actor) => {
    const ids = formData
      .getAll("incidentIds")
      .filter((value): value is string => typeof value === "string" && value.trim().length > 0);
    const created = await createCase({ summary: text(formData, "summary"), incidentIds: ids, actor });
    revalidatePath("/admin");
    return { caseCode: created.caseCode };
  });
}

export async function attachIncidentToCase(formData: FormData): Promise<EmptyResult> {
  return runAdminAction("moderation:link", async (actor) => {
    const incidentId = await incidentIdOf(formData);
    const caseId = text(formData, "caseId");
    if (!caseId) throw new ServiceError("VALIDATION", "A case id is required.");
    const relation = optionalEnum<CaseRelation>(
      text(formData, "relation"),
      CASE_RELATIONS,
      "case relation",
    );
    await linkIncident({ incidentId, caseId, relation, actor });
    revalidateIncident(incidentId);
    return {};
  });
}

/* --------------------- form-action aliases used by UI ---------------------- */

export async function setConcealment(formData: FormData): Promise<void> {
  const raw = text(formData, "concealmentStatus") ?? text(formData, "value") ?? text(formData, "status");
  const decision = optionalEnum<"GRANTED" | "DENIED" | "REVOKED">(
    raw,
    CONCEALMENT_DECISIONS,
    "concealment decision",
  );
  if (!decision) throw new ServiceError("VALIDATION", "A concealment decision is required.");
  return asFormAction(formData, () => applyConcealment(formData, decision));
}

export async function setStatus(formData: FormData): Promise<void> {
  const isModeration = text(formData, "field") === "moderationStatus" || formData.get("moderationStatus") !== null;
  return asFormAction(formData, (data) =>
    isModeration ? updateModerationStatus(data) : setIncidentStatus(data),
  );
}

export async function assignIncident(formData: FormData): Promise<void> {
  return asFormAction(formData, applyAssign);
}

export async function addNote(formData: FormData): Promise<void> {
  return asFormAction(formData, applyNote);
}

export async function addFlag(formData: FormData): Promise<void> {
  return asFormAction(formData, applyFlag);
}

export async function resolveFlag(formData: FormData): Promise<void> {
  return asFormAction(formData, applyResolveFlag);
}
