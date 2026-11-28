/** Append-only audit/event writes shared by the incident and moderation services. */

import { headers } from "next/headers";
import type {
  AnalyticsEventType,
  AuditEventType,
  EventType,
  EventVisibility,
  Prisma,
  PrismaClient,
} from "@/generated/prisma/client";
import { hashIp } from "@/lib/crypto";
import { getServerEnv } from "@/lib/env";
import type { ActorContext } from "./types";

/** Accepts either the root client or a `$transaction` client. */
export type DbClient = PrismaClient | Prisma.TransactionClient;

/**
 * Read the client IP without ever persisting the raw value.
 *
 * Forwarded headers are client-controlled unless the app is known to sit
 * behind a trusted reverse proxy, so they are ignored by default. Set
 * TRUST_PROXY=true only when the immediate peer is a proxy you control.
 */
export async function requestIp(): Promise<string | null> {
  if (process.env.TRUST_PROXY !== "true") return null;
  const received = await headers();
  const forwarded = received.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0];
    return first?.trim() || null;
  }
  return received.get("x-real-ip")?.trim() || null;
}

export function auditIpHash(ip: string | null | undefined): string | null {
  return hashIp(ip, getServerEnv().AUDIT_IP_SALT);
}

export type EventInput = {
  incidentId: string;
  eventType: EventType;
  actor: ActorContext;
  fromValue?: string | null;
  toValue?: string | null;
  metadata?: Record<string, unknown>;
  reason?: string | null;
  visibility?: EventVisibility;
  ipHash?: string | null;
};

export async function writeEvent(db: DbClient, input: EventInput): Promise<void> {
  await db.incidentEvent.create({
    data: {
      incidentId: input.incidentId,
      eventType: input.eventType,
      actorUserId: input.actor.userId ?? null,
      actorReporterId: input.actor.identityId ?? null,
      fromValue: input.fromValue ?? null,
      toValue: input.toValue ?? null,
      metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      reason: input.reason ?? null,
      ipHash: input.ipHash ?? null,
      visibility: input.visibility ?? "INTERNAL",
    },
  });
}

export type AuditInput = {
  eventType: AuditEventType;
  actor: ActorContext;
  incidentId?: string | null;
  actionSummary?: string | null;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  ipHash?: string | null;
};

export async function writeAudit(db: DbClient, input: AuditInput): Promise<void> {
  await db.auditLog.create({
    data: {
      eventType: input.eventType,
      incidentId: input.incidentId ?? null,
      actorUserId: input.actor.userId ?? null,
      actorReporterId: input.actor.identityId ?? null,
      actionSummary: input.actionSummary ?? null,
      ipHash: input.ipHash ?? null,
      before: (input.before ?? {}) as Prisma.InputJsonValue,
      after: (input.after ?? {}) as Prisma.InputJsonValue,
    },
  });
}

export type AnalyticsInput = {
  eventType: AnalyticsEventType;
  incidentId?: string | null;
  reporterId?: string | null;
  payload?: Record<string, unknown>;
};

export async function writeAnalytics(db: DbClient, input: AnalyticsInput): Promise<void> {
  await db.analyticsEvent.create({
    data: {
      eventType: input.eventType,
      incidentId: input.incidentId ?? null,
      reporterId: input.reporterId ?? null,
      payload: (input.payload ?? {}) as Prisma.InputJsonValue,
    },
  });
}
