import { describe, expect, it } from "vitest";
import { runRules } from "../../src/lib/agent-court/rules";
import { runRole } from "../../src/lib/agent-court/roles";
import type { AgentRole, LlmAssessment } from "../../src/lib/agent-court/types";
import { makeContext } from "./fixtures";

const CLEAN_LLM: LlmAssessment = {
  provider: "openai",
  model: "test-model",
  degraded: false,
  degradedReason: null,
  suggestedRiskScore: 90,
  confidence: 0.8,
  narrativeRisk: "high",
  falsePositiveCodes: [],
  resourceCategories: ["crisis_support"],
};

describe("court roles", () => {
  it("judge synthesises an advisory verdict from the other roles", () => {
    const context = makeContext({ severityRating: 4, hasEvidence: false });
    const findings = runRules(context);
    const roles: readonly AgentRole[] = ["INTAKE", "INVESTIGATOR", "CRITIC", "RESEARCHER", "FIXER"];
    const verdicts = roles.map((role) => runRole(role, context, findings, null));
    const judge = runRole("JUDGE", context, findings, null, verdicts);

    expect(judge.role).toBe("JUDGE");
    expect(judge.riskScore).toBeGreaterThanOrEqual(0);
    expect(judge.riskScore).toBeLessThanOrEqual(100);
    expect(judge.confidence).toBeGreaterThanOrEqual(0);
    expect(judge.confidence).toBeLessThanOrEqual(1);
    expect(judge.summary.toLowerCase()).toContain("advisory — human decision required");
    expect(judge.recommendation.toLowerCase()).toContain("advisory — human decision required");
    expect(judge.output).toMatchObject({ advisory: true, humanDecisionRequired: true });
    expect(judge.output.roleScores).toHaveProperty("INVESTIGATOR");
  });

  it("investigator weights duplicates and repeat reporters", () => {
    const base = makeContext();
    const flagged = makeContext({
      priorIncidentCount: 3,
      duplicateCandidates: [
        { incidentId: "a", referenceCode: "PG-2", score: 1, method: "exact_hash" },
        { incidentId: "b", referenceCode: "PG-3", score: 0.9, method: "similarity" },
      ],
    });
    const plainVerdict = runRole("INVESTIGATOR", base, runRules(base), null);
    const flaggedVerdict = runRole("INVESTIGATOR", flagged, runRules(flagged), null);
    expect(flaggedVerdict.riskScore).toBeGreaterThan(plainVerdict.riskScore);
  });

  it("critic downgrades weak findings and flags bias risks", () => {
    const context = makeContext({ narrative: "Short.", anonymizeRequested: true, priorIncidentCount: 1 });
    const findings = runRules(context);
    const critic = runRole("CRITIC", context, findings, null);
    expect(critic.output.downgradeCount).toBeGreaterThan(0);
    expect(critic.output.biasRisks).toContain("repeated-reporter-weighting");
    expect(critic.riskScore).toBeLessThanOrEqual(runRole("INTAKE", context, findings).riskScore);
  });

  it("researcher maps harms and classifications to resource categories", () => {
    const context = makeContext({
      classification: "doxxing",
      harms: [
        { harmCategory: "ptsd_symptoms", harmType: "psychological", severityScore: 3, duration: "ongoing" },
      ],
    });
    const verdict = runRole("RESEARCHER", context, runRules(context), CLEAN_LLM);
    expect(verdict.output.resourceCategories).toContain("privacy_restoration");
    expect(verdict.output.resourceCategories).toContain("trauma_support");
  });

  it("fixer produces concrete remediation steps", () => {
    const context = makeContext({ narrative: "I want to end my life." });
    const verdict = runRole("FIXER", context, runRules(context), null);
    expect(verdict.output.actions).toContain(
      "Surface crisis and safety resources prominently to the reporter.",
    );
  });

  it("judge blends a clean LLM suggestion but ignores a degraded one", () => {
    const context = makeContext({ severityRating: 3 });
    const findings = runRules(context);
    const degraded: LlmAssessment = { ...CLEAN_LLM, degraded: true, suggestedRiskScore: 100 };
    const withClean = runRole("JUDGE", context, findings, CLEAN_LLM, []);
    const withDegraded = runRole("JUDGE", context, findings, degraded, []);
    expect(withClean.riskScore).not.toBe(withDegraded.riskScore);
    expect(withDegraded.output).toMatchObject({ degraded: true });
  });
});
