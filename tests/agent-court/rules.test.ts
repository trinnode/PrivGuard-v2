import { describe, expect, it } from "vitest";
import { runRules, scanNarrativeSignals } from "../../src/lib/agent-court/rules";
import type { AgentFinding } from "../../src/lib/agent-court/types";
import { BENIGN_NARRATIVE, makeContext } from "./fixtures";

function codes(findings: readonly AgentFinding[]): string[] {
  return findings.map((finding) => finding.code);
}

describe("deterministic rules", () => {
  it("does not fire on a benign narrative", () => {
    const findings = runRules(makeContext());
    expect(codes(findings)).toEqual([]);
  });

  it("detects strong distress language at critical severity", () => {
    const finding = runRules(makeContext({ narrative: "I want to kill myself, I cannot go on." }))
      .find((f) => f.code === "DISTRESS_KEYWORDS");
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe("CRITICAL");
    expect(finding?.evidence).toMatchObject({ keywordMatched: true, strongLanguage: true });
  });

  it("detects softer distress language at high severity", () => {
    const finding = runRules(makeContext({ narrative: "I feel hopeless and full of despair every day." }))
      .find((f) => f.code === "DISTRESS_KEYWORDS");
    expect(finding?.severity).toBe("HIGH");
  });

  it("detects unsafe email, phone and URL disclosures", () => {
    const narrative = `${BENIGN_NARRATIVE} Contact jane.doe@example.com or +1 (555) 413-2299 via https://example.org/x.`;
    const found = codes(runRules(makeContext({ narrative })));
    expect(found).toContain("UNSAFE_EMAIL_DISCLOSURE");
    expect(found).toContain("UNSAFE_PHONE_DISCLOSURE");
    expect(found).toContain("UNSAFE_URL_DISCLOSURE");
    expect(scanNarrativeSignals(narrative)).toMatchObject({
      emailPresent: true,
      phonePresent: true,
      urlPresent: true,
    });
  });

  it("flags a critical severity rating", () => {
    const finding = runRules(makeContext({ severityRating: 4 }))
      .find((f) => f.code === "CRITICAL_SEVERITY_RATING");
    expect(finding?.severity).toBe("CRITICAL");
  });

  it("flags ongoing harm duration and authority-figure actors", () => {
    const found = codes(
      runRules(
        makeContext({
          actorInvolvement: "authority_figure",
          harms: [{ harmCategory: "distress", harmType: "psychological", severityScore: 3, duration: "ongoing" }],
        }),
      ),
    );
    expect(found).toContain("ONGOING_DURATION");
    expect(found).toContain("AUTHORITY_FIGURE_ACTOR");
  });

  it("weights repeated reporters and duplicate candidates", () => {
    const found = codes(
      runRules(
        makeContext({
          priorIncidentCount: 2,
          duplicateCandidates: [
            { incidentId: "a", referenceCode: "PG-0002", score: 1, method: "exact_hash" },
            { incidentId: "b", referenceCode: "PG-0003", score: 0.83, method: "similarity" },
          ],
        }),
      ),
    );
    expect(found).toContain("REPEATED_REPORTER");
    expect(found).toContain("DUPLICATE_EXACT");
    expect(found).toContain("DUPLICATE_SIMILARITY");
  });

  it("flags sparse narratives and missing evidence for severe cases", () => {
    const found = codes(
      runRules(makeContext({ narrative: "Too short.", severityRating: 4, hasEvidence: false })),
    );
    expect(found).toContain("SPARSE_NARRATIVE");
    expect(found).toContain("MISSING_EVIDENCE_SEVERE");
  });

  it("flags concealment requests and high-risk harm categories", () => {
    const found = codes(
      runRules(
        makeContext({
          concealmentStatus: "REQUESTED",
          harms: [
            { harmCategory: "physical_safety", harmType: "tangible", severityScore: 4, duration: "repeated_short" },
            { harmCategory: "ptsd_symptoms", harmType: "psychological", severityScore: 3, duration: "repeated_long" },
          ],
        }),
      ),
    );
    expect(found).toContain("CONCEALMENT_REQUEST");
    expect(found).toContain("HARM_PHYSICAL_SAFETY");
    expect(found).toContain("HARM_PTSD_SYMPTOMS");
  });

  it("never leaks narrative text into finding evidence", () => {
    const narrative = "My private email is jane.doe@example.com and I feel hopeless.";
    const findings = runRules(makeContext({ narrative }));
    expect(findings.length).toBeGreaterThan(0);
    const serialized = JSON.stringify(findings.map((finding) => finding.evidence));
    expect(serialized).not.toContain("jane.doe@example.com");
    expect(serialized).not.toContain("hopeless");
    for (const finding of findings) {
      for (const value of Object.values(finding.evidence)) {
        expect(["boolean", "number", "string"]).toContain(typeof value);
      }
    }
  });
});
