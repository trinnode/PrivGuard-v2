import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentActor } from "@/lib/services/actor";
import { auditIpHash } from "@/lib/services/audit";
import { isServiceError, ServiceError } from "@/lib/services/types";
import { concealmentActive, toCsv, toJson, type ExportIncident } from "@/lib/export";

export const dynamic = "force-dynamic";

/** GET /api/exports?reference=PG-XXXXXXXX&format=csv|json */
export async function GET(request: Request) {
  try {
    const actor = await currentActor();
    if (!actor.userId && !actor.identityId) {
      throw new ServiceError("FORBIDDEN", "Sign in or use your private reporter token to export.");
    }

    const url = new URL(request.url);
    const reference = url.searchParams.get("reference")?.trim().toUpperCase();
    if (!reference) throw new ServiceError("VALIDATION", "A report reference is required.");

    const format = url.searchParams.get("format") === "json" ? "json" : "csv";
    const staff = actor.role === "ADMIN" || actor.role === "MODERATOR";

    const incident = await prisma.incident.findUnique({
      where: { referenceCode: reference },
      include: {
        harms: true,
        reporter: {
          select: {
            alias: true,
            user: { select: { email: true, name: true, institution: true } },
          },
        },
      },
    });
    if (!incident) throw new ServiceError("NOT_FOUND", "Report not found.");

    const ownsByIdentity = !!actor.identityId && incident.reporterId === actor.identityId;
    const ownsByAccount = !!actor.userId && incident.accountOwnerId === actor.userId;
    if (!staff && !ownsByIdentity && !ownsByAccount) {
      throw new ServiceError("FORBIDDEN", "You do not have access to this report.");
    }

    const exportRecord: ExportIncident = {
      referenceCode: incident.referenceCode,
      status: incident.status,
      classification: incident.classification,
      platformCategory: incident.platformCategory,
      platformName: incident.platformName,
      dateOfOccurrence: incident.dateOfOccurrence.toISOString(),
      severityRating: incident.severityRating,
      narrative: incident.narrative,
      actorInvolvement: incident.actorInvolvement,
      actorDescription: incident.actorDescription,
      createdAt: incident.createdAt.toISOString(),
      concealmentStatus: incident.concealmentStatus,
      anonymizeRequested: incident.anonymizeRequested,
      reporter: {
        email: incident.reporter?.user?.email ?? null,
        name: incident.reporter?.user?.name ?? null,
        institution: incident.reporter?.user?.institution ?? null,
        alias: incident.reporter?.alias ?? null,
      },
      harms: incident.harms.map((harm) => ({
        harmCategory: harm.harmCategory,
        harmType: harm.harmType,
        severityScore: harm.severityScore,
        duration: harm.duration,
        elaboration: harm.elaboration,
      })),
    };

    const concealed = concealmentActive(exportRecord);
    const body = format === "json" ? toJson([exportRecord]) : toCsv([exportRecord]);

    await prisma.auditLog.create({
      data: {
        eventType: "INCIDENT_EXPORTED",
        incidentId: incident.id,
        actorUserId: actor.userId ?? null,
        actorReporterId: actor.identityId ?? null,
        ipHash: auditIpHash(actor.ip ?? null),
        actionSummary: `Exported ${reference} as ${format.toUpperCase()} (concealed=${concealed})`,
      },
    });

    return new NextResponse(body, {
      headers: {
        "Content-Type": format === "json" ? "application/json; charset=utf-8" : "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${reference}.${format}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const status = isServiceError(error)
      ? error.code === "NOT_FOUND"
        ? 404
        : error.code === "FORBIDDEN"
          ? 403
          : 400
      : 500;
    const message = isServiceError(error) ? error.message : "Export failed.";
    return NextResponse.json({ error: message }, { status });
  }
}
