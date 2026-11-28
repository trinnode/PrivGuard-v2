import type { PrismaClient } from "@/generated/prisma/client";
import { getServerEnv } from "@/lib/env";
import { hmac, normalizeText, similarity } from "@/lib/crypto";

export type DuplicateCandidate = {
  incidentId: string;
  referenceCode: string;
  score: number;
  method: "exact_hash" | "similarity" | "reporter_repeat";
};

export type FingerprintInput = {
  classification: string;
  platformCategory: string;
  dateOfOccurrence: string;
  narrative: string;
};

/** Keyed hash: the fingerprint cannot be reversed into the narrative. */
export function computeContentHash(input: FingerprintInput): string {
  // Canonicalise the date here so callers may pass either "YYYY-MM-DD" or a
  // full ISO timestamp and still produce the same fingerprint.
  const parsed = new Date(input.dateOfOccurrence);
  const day = Number.isNaN(parsed.getTime())
    ? input.dateOfOccurrence
    : parsed.toISOString().slice(0, 10);
  const normalized = [
    normalizeText(input.classification),
    normalizeText(input.platformCategory),
    day,
    normalizeText(input.narrative),
  ].join("|");
  return hmac(getServerEnv().FINGERPRINT_SECRET, normalized);
}

export type FindDuplicatesInput = FingerprintInput & {
  contentHash: string;
  reporterId?: string | null;
  excludeIncidentId?: string;
  windowDays?: number;
  threshold?: number;
};

/**
 * Deterministic, privacy-preserving duplicate detection.
 * - exact keyed hash match => 1.0
 * - lexical similarity over normalised narratives => 0..1
 * - same pseudonymous reporter + same classification => "reporter_repeat"
 */
export async function findDuplicateCandidates(
  db: PrismaClient,
  input: FindDuplicatesInput,
): Promise<DuplicateCandidate[]> {
  const windowDays = input.windowDays ?? 45;
  const threshold = input.threshold ?? 0.78;
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);
  const candidates = await db.incident.findMany({
    where: {
      id: input.excludeIncidentId ? { not: input.excludeIncidentId } : undefined,
      createdAt: { gte: since },
      OR: [
        { contentHash: input.contentHash },
        { classification: input.classification },
        ...(input.reporterId ? [{ reporterId: input.reporterId }] : []),
      ],
    },
    select: {
      id: true,
      referenceCode: true,
      classification: true,
      narrative: true,
      reporterId: true,
      contentHash: true,
    },
    take: 200,
    orderBy: { createdAt: "desc" },
  });

  const results: DuplicateCandidate[] = [];
  for (const candidate of candidates) {
    if (candidate.contentHash === input.contentHash) {
      results.push({
        incidentId: candidate.id,
        referenceCode: candidate.referenceCode,
        score: 1,
        method: "exact_hash",
      });
      continue;
    }
    const score = similarity(input.narrative, candidate.narrative);
    if (score >= threshold) {
      results.push({
        incidentId: candidate.id,
        referenceCode: candidate.referenceCode,
        score: Number(score.toFixed(3)),
        method: "similarity",
      });
      continue;
    }
    if (
      input.reporterId &&
      candidate.reporterId === input.reporterId &&
      candidate.classification === input.classification
    ) {
      results.push({
        incidentId: candidate.id,
        referenceCode: candidate.referenceCode,
        score: 0.6,
        method: "reporter_repeat",
      });
    }
  }
  return results.sort((a, b) => b.score - a.score).slice(0, 10);
}
