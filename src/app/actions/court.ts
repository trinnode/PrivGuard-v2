"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { sha256 } from "@/lib/crypto";
import { checkRateLimit } from "@/lib/rate-limit";
import { currentActor, requireStaff } from "@/lib/services/actor";
import { auditIpHash } from "@/lib/services/audit";
import { errorMessage, ServiceError, type ActionResult } from "@/lib/services/types";

/**
 * Enqueue an advisory agent-court run. No verdict is applied automatically:
 * the run stays PENDING for human review.
 */
export async function enqueueCourtRun(
  formData: FormData,
): Promise<ActionResult<{ runId: string }>> {
  try {
    const actor = requireStaff(await currentActor());
    const limit = checkRateLimit({ route: "court:run", userId: actor.userId, ip: actor.ip, max: 20 });
    if (!limit.allowed) {
      return { ok: false, error: `Too many requests. Try again in ${limit.retryAfter} seconds.` };
    }

    const rawId = formData.get("incidentId");
    const rawReference = formData.get("reference");
    let incidentId: string | null = typeof rawId === "string" && rawId.trim() ? rawId.trim() : null;
    if (!incidentId && typeof rawReference === "string" && rawReference.trim()) {
      const found = await prisma.incident.findUnique({
        where: { referenceCode: rawReference.trim() },
        select: { id: true },
      });
      incidentId = found?.id ?? null;
    }
    if (!incidentId) throw new ServiceError("VALIDATION", "An incident id or reference is required.");

    const snapshot = await prisma.incident.findUnique({
      where: { id: incidentId },
      select: {
        id: true,
        referenceCode: true,
        classification: true,
        platformCategory: true,
        narrative: true,
        severityRating: true,
        contentHash: true,
        status: true,
      },
    });
    if (!snapshot) throw new ServiceError("NOT_FOUND", "Report not found.");

    const inputHash = sha256(
      JSON.stringify({
        id: snapshot.id,
        classification: snapshot.classification,
        platformCategory: snapshot.platformCategory,
        severityRating: snapshot.severityRating,
        contentHash: snapshot.contentHash,
        status: snapshot.status,
        narrative: snapshot.narrative,
      }),
    );

    const run = await prisma.$transaction(async (tx) => {
      const created = await tx.agentRun.create({
        data: {
          incidentId,
          status: "QUEUED",
          triggeredById: actor.userId ?? null,
          provider: "rules",
          model: "deterministic-v1",
          inputHash,
          humanReview: "PENDING",
        },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          eventType: "AGENT_RUN",
          incidentId,
          actorUserId: actor.userId ?? null,
          actionSummary: "Agent court run queued",
          ipHash: auditIpHash(actor.ip ?? null),
          after: { runId: created.id, inputHash },
        },
      });
      return created;
    });

    revalidatePath("/admin");
    revalidatePath(`/incidents/${snapshot.referenceCode}`);
    return { ok: true, runId: run.id };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

/** Form-action alias: React form actions must resolve to void. */
export async function requestCourtRun(formData: FormData): Promise<void> {
  const result = await enqueueCourtRun(formData);
  if (!result.ok) console.error("Court run request failed:", result.error);
}
