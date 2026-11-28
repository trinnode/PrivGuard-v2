import type { AgentContext } from "../../src/lib/agent-court/types";

/** A deliberately long, benign narrative: no distress, PII or URL signals. */
export const BENIGN_NARRATIVE =
  "Someone I know accessed my social media account and posted messages I did not author. " +
  "I reported it to the platform and changed my password afterwards. " +
  "I would like a moderator to review the timeline and confirm what happened.";

export function makeContext(overrides: Partial<AgentContext> = {}): AgentContext {
  return {
    incidentId: "inc_test_001",
    referenceCode: "PG-0001",
    narrative: BENIGN_NARRATIVE,
    actorDescription: null,
    platformCategory: "social_media",
    platformName: null,
    classification: "harassment",
    actorInvolvement: "known_person",
    severityRating: 2,
    hasEvidence: true,
    evidenceMimePresent: true,
    dateOfOccurrence: "2026-01-01T00:00:00.000Z",
    status: "SUBMITTED",
    moderationStatus: "UNMODERATED",
    concealmentStatus: "NONE",
    isAnonymous: true,
    anonymizeRequested: false,
    harms: [],
    duplicateCandidates: [],
    priorIncidentCount: 0,
    reporterAlias: "ANON-ABCDEF",
    ...overrides,
  };
}
