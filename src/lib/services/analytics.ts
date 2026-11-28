/** Aggregate-only analytics. No free text and no per-reporter identifiers leave this module. */

import { prisma } from "@/lib/prisma";
import { INCIDENT_CLASSIFICATIONS, PLATFORM_CATEGORIES } from "@/lib/taxonomy";
import { MIN_CELL_SIZE, type ActorContext } from "./types";

export type CountBucket = { key: string; count: number };

export type GroupedCounts = {
  /** Cells at or above the minimum cell size. */
  buckets: CountBucket[];
  /** Number of suppressed cells (never their values). */
  suppressedBuckets: number;
  /** Total records hidden by suppression, so grand totals stay meaningful. */
  suppressedCount: number;
};

/**
 * k-anonymity guard: any grouped breakdown that could single out a reporter
 * drops cells smaller than MIN_CELL_SIZE and reports only how much was hidden.
 */
export function enforceMinCell(
  rows: readonly CountBucket[],
  minimum: number = MIN_CELL_SIZE,
): GroupedCounts {
  const visible: CountBucket[] = [];
  let suppressedBuckets = 0;
  let suppressedCount = 0;
  for (const row of rows) {
    if (row.count >= minimum) visible.push({ key: row.key, count: row.count });
    else {
      suppressedBuckets += 1;
      suppressedCount += row.count;
    }
  }
  return { buckets: visible, suppressedBuckets, suppressedCount };
}

function withZeroFilledKeys(
  keys: readonly string[],
  rows: readonly CountBucket[],
): CountBucket[] {
  const counts = new Map(rows.map((row) => [row.key, row.count]));
  return keys.map((key) => ({ key, count: counts.get(key) ?? 0 }));
}

const STATUS_KEYS = ["DRAFT", "SUBMITTED", "UNDER_REVIEW", "RESOLVED", "CLOSED"] as const;
const CLASSIFICATION_KEYS = INCIDENT_CLASSIFICATIONS.map((item) => item.value);
const PLATFORM_KEYS = PLATFORM_CATEGORIES.map((item) => item.value);
const SEVERITY_KEYS = ["1", "2", "3", "4"] as const;
const CONCEALMENT_KEYS = ["NONE", "REQUESTED", "GRANTED", "DENIED", "REVOKED"] as const;

export type AdminAnalytics = {
  totalReports: number;
  byStatus: GroupedCounts;
  byClassification: GroupedCounts;
  byPlatform: GroupedCounts;
  bySeverity: GroupedCounts;
  dailyTrend: GroupedCounts;
  harmDistribution: GroupedCounts;
  concealmentQueue: GroupedCounts;
  flaggedIncidents: number;
  openFlags: number;
  minimumCellSize: number;
  generatedAt: string;
};

/** Site-wide aggregates. Every grouped result passes the minimum-cell guard. */
export async function getAdminAnalytics(): Promise<AdminAnalytics> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalReports,
    statusRows,
    classificationRows,
    platformRows,
    severityRows,
    concealmentRows,
    harmRows,
    recent,
    openFlags,
    flaggedIncidents,
  ] = await Promise.all([
    prisma.incident.count(),
    prisma.incident.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.incident.groupBy({ by: ["classification"], _count: { _all: true } }),
    prisma.incident.groupBy({ by: ["platformCategory"], _count: { _all: true } }),
    prisma.incident.groupBy({ by: ["severityRating"], _count: { _all: true } }),
    prisma.incident.groupBy({ by: ["concealmentStatus"], _count: { _all: true } }),
    prisma.harm.groupBy({ by: ["harmCategory"], _count: { _all: true } }),
    prisma.incident.findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true },
      take: 100_000,
    }),
    prisma.incidentFlag.count({ where: { status: { in: ["OPEN", "INVESTIGATING"] } } }),
    prisma.incidentFlag.groupBy({
      by: ["incidentId"],
      where: { status: { in: ["OPEN", "INVESTIGATING"] } },
      _count: { _all: true },
    }),
  ]);

  const dayCounts = new Map<string, number>();
  for (const row of recent) {
    const day = row.createdAt.toISOString().slice(0, 10);
    dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
  }
  const daily: CountBucket[] = [...dayCounts.entries()].map(([key, count]) => ({ key, count }));

  return {
    totalReports,
    byStatus: enforceMinCell(
      withZeroFilledKeys(
        STATUS_KEYS,
        statusRows.map((row) => ({ key: row.status, count: row._count._all })),
      ),
    ),
    byClassification: enforceMinCell(
      withZeroFilledKeys(
        CLASSIFICATION_KEYS,
        classificationRows.map((row) => ({ key: row.classification, count: row._count._all })),
      ),
    ),
    byPlatform: enforceMinCell(
      withZeroFilledKeys(
        PLATFORM_KEYS,
        platformRows.map((row) => ({ key: row.platformCategory, count: row._count._all })),
      ),
    ),
    bySeverity: enforceMinCell(
      withZeroFilledKeys(
        SEVERITY_KEYS,
        severityRows.map((row) => ({ key: String(row.severityRating), count: row._count._all })),
      ),
    ),
    dailyTrend: enforceMinCell(daily),
    harmDistribution: enforceMinCell(
      harmRows.map((row) => ({ key: row.harmCategory, count: row._count._all })),
    ),
    concealmentQueue: enforceMinCell(
      withZeroFilledKeys(
        CONCEALMENT_KEYS,
        concealmentRows.map((row) => ({ key: row.concealmentStatus, count: row._count._all })),
      ),
    ),
    flaggedIncidents: flaggedIncidents.length,
    openFlags,
    minimumCellSize: MIN_CELL_SIZE,
    generatedAt: new Date().toISOString(),
  };
}

export type ReporterDashboard = {
  total: number;
  byStatus: Record<string, number>;
  concealedCount: number;
  flaggedCount: number;
  duplicateCount: number;
  recentReports: {
    referenceCode: string;
    status: string;
    classification: string;
    createdAt: string;
  }[];
};

/**
 * Reporter-scoped dashboard. Because every row belongs to the caller, the
 * k-anonymity guard does not apply here — but still no narrative is returned.
 */
export async function getReporterDashboard(actor: ActorContext): Promise<ReporterDashboard> {
  const clauses = [];
  if (actor.identityId) clauses.push({ reporterId: actor.identityId });
  if (actor.userId) clauses.push({ accountOwnerId: actor.userId });
  if (clauses.length === 0) {
    return {
      total: 0,
      byStatus: {},
      concealedCount: 0,
      flaggedCount: 0,
      duplicateCount: 0,
      recentReports: [],
    };
  }
  const where = { OR: clauses };

  const [rows, flagged, duplicates] = await Promise.all([
    prisma.incident.findMany({
      where,
      select: {
        referenceCode: true,
        status: true,
        classification: true,
        createdAt: true,
        concealmentStatus: true,
        duplicateCandidate: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.incidentFlag.groupBy({
      by: ["incidentId"],
      where: { incident: where, status: { in: ["OPEN", "INVESTIGATING"] } },
      _count: { _all: true },
    }),
    prisma.incident.count({ where: { ...where, duplicateCandidate: true } }),
  ]);

  const byStatus: Record<string, number> = {};
  for (const status of STATUS_KEYS) byStatus[status] = 0;
  let concealedCount = 0;
  for (const row of rows) {
    byStatus[row.status] = (byStatus[row.status] ?? 0) + 1;
    if (row.concealmentStatus === "GRANTED" || row.concealmentStatus === "REQUESTED") {
      concealedCount += 1;
    }
  }

  return {
    total: rows.length,
    byStatus,
    concealedCount,
    flaggedCount: flagged.length,
    duplicateCount: duplicates,
    recentReports: rows.slice(0, 20).map((row) => ({
      referenceCode: row.referenceCode,
      status: row.status,
      classification: row.classification,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}
