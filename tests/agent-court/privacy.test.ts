import { describe, expect, it } from "vitest";
import { buildAgentPayload, redactForLog } from "../../src/lib/agent-court/privacy";
import { runRules } from "../../src/lib/agent-court/rules";
import { makeContext } from "./fixtures";

describe("privacy boundary", () => {
  it("builds a payload with no narrative, names, emails, phones, IPs or internal keys", () => {
    const context = makeContext({
      narrative:
        "Jane Doe from 10.2.4.8 emailed me at jane.doe@example.com and called +1 (555) 413-2299. " +
        "I feel hopeless about it. See https://example.org/secret for the full story.",
      actorDescription: "Principal Jane Doe, jane.doe@example.com",
      referenceCode: "PG-SECRET-0001",
      severityRating: 4,
      priorIncidentCount: 2,
      harms: [
        { harmCategory: "physical_safety", harmType: "tangible", severityScore: 4, duration: "ongoing" },
      ],
      duplicateCandidates: [
        { incidentId: "inc_secret", referenceCode: "PG-SECRET-0002", score: 1, method: "exact_hash" },
      ],
    });
    const findings = runRules(context);
    const payload = buildAgentPayload(context, findings);
    const serialized = JSON.stringify(payload);

    for (const forbidden of [
      "Jane Doe",
      "10.2.4.8",
      "jane.doe@example.com",
      "413-2299",
      "https://example.org/secret",
      "hopeless",
      "PG-SECRET-0001",
      "PG-SECRET-0002",
      "inc_secret",
      "Principal",
    ]) {
      expect(serialized).not.toContain(forbidden);
    }

    expect(payload.subject.alias).toBe("ANON-ABCDEF");
    expect(payload.taxonomy.classification).toBe("harassment");
    expect(payload.taxonomy.severityRating).toBe(4);
    expect(payload.taxonomy.severityBand).toBe("critical");
    expect(payload.harms.categories).toContain("physical_safety");
    expect(payload.harms.physicalSafetyPresent).toBe(true);
    expect(payload.duplicates.exactCount).toBe(1);
    expect(payload.reporter.priorIncidentCount).toBe(2);
    expect(payload.findings.every((f) => "code" in f && "severity" in f)).toBe(true);
  });

  it("caps narrative exposure to a length bucket rather than text", () => {
    const context = makeContext({ narrative: "x".repeat(1200) });
    const payload = buildAgentPayload(context);
    expect(payload.signals.narrativeLengthBucket).toBe("long");
    expect(JSON.stringify(payload)).not.toContain("xxxxx");
  });

  it("redacts arbitrary log input while preserving booleans, counts and enum tokens", () => {
    const redacted = redactForLog({
      email: "someone@example.com",
      note: "free narrative about a person",
      token: "sk-live-abc123",
      severity: "CRITICAL",
      count: 3,
      ok: true,
      nested: { alias: "ANON-ABCDEF", ip: "10.0.0.1" },
    });
    expect(redacted).toEqual({
      email: "[REDACTED]",
      note: "[REDACTED]",
      token: "[REDACTED]",
      severity: "CRITICAL",
      count: 3,
      ok: true,
      nested: { alias: "ANON-ABCDEF", ip: "[REDACTED]" },
    });
  });
});
