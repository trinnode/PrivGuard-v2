import { describe, expect, it } from "vitest";
import {
  concealmentActive,
  redactText,
  toCsv,
  toJson,
  type ExportIncident,
} from "../../src/lib/export";

const base: ExportIncident = {
  referenceCode: "PG-ABCDEF12",
  concealmentStatus: "GRANTED",
  anonymizeRequested: false,
  reporter: {
    email: "student@example.edu",
    name: "Jane Doe",
    institution: "Example University",
    alias: "ANON-ABC123",
  },
  status: "SUBMITTED",
  classification: "doxxing",
  platformCategory: "social_media",
  platformName: "Example Social",
  dateOfOccurrence: "2026-01-15",
  severityRating: 3,
  narrative: "Jane Doe from Example University (student@example.edu) posted my details; see PG-ABCDEF12.",
  actorInvolvement: "known_person",
  actorDescription: "ANON-ABC123 contacted me",
  createdAt: "2026-01-16T10:00:00.000Z",
  harms: [
    {
      harmCategory: "anxiety",
      harmType: "psychological",
      severityScore: 3,
      duration: "ongoing",
      elaboration: "Jane Doe kept messaging me.",
    },
  ],
};

describe("concealmentActive", () => {
  it("is true only for GRANTED or a pending request with anonymisation opted in", () => {
    expect(concealmentActive({ concealmentStatus: "GRANTED" })).toBe(true);
    expect(concealmentActive({ concealmentStatus: "REQUESTED", anonymizeRequested: true })).toBe(true);
    expect(concealmentActive({ concealmentStatus: "REQUESTED", anonymizeRequested: false })).toBe(false);
    expect(concealmentActive({ concealmentStatus: "REQUESTED" })).toBe(false);
  });

  it("honours a user-level anonymisation preference when no staff decision overrides it", () => {
    expect(concealmentActive({ concealmentStatus: "NONE", anonymizeRequested: true })).toBe(true);
    expect(concealmentActive({ concealmentStatus: "NONE", anonymizeRequested: false })).toBe(false);
    // A human denial or revocation is authoritative.
    for (const status of ["DENIED", "REVOKED"]) {
      expect(concealmentActive({ concealmentStatus: status, anonymizeRequested: true })).toBe(false);
    }
    // Unknown states fail towards privacy when the reporter asked for it.
    expect(concealmentActive({ concealmentStatus: "SOMETHING_ELSE", anonymizeRequested: true })).toBe(true);
  });
});

describe("redactText", () => {
  it("replaces every identity token when concealment is active", () => {
    const redacted = redactText(base.narrative, base);
    expect(redacted).not.toContain("Jane Doe");
    expect(redacted).not.toContain("student@example.edu");
    expect(redacted).not.toContain("Example University");
    expect(redacted).not.toContain("PG-ABCDEF12");
    expect(redacted).toContain("[REDACTED]");
  });

  it("leaves text untouched when concealment is inactive", () => {
    const visible = { ...base, concealmentStatus: "DENIED" as const };
    expect(redactText(base.narrative, visible)).toBe(base.narrative);
  });

  it("handles empty input as an empty string", () => {
    expect(redactText(null, base)).toBe("");
    expect(redactText(undefined, base)).toBe("");
  });
});

describe("exports", () => {
  it("redacts CSV cells including reference, narrative, actor and harm elaboration", () => {
    const csv = toCsv([base]);
    expect(csv.startsWith("referenceCode,status,classification,")).toBe(true);
    expect(csv).not.toContain("Jane Doe");
    expect(csv).not.toContain("student@example.edu");
    expect(csv).not.toContain("PG-ABCDEF12");
    expect(csv).toContain("[REDACTED]");
    expect(csv.split("\r\n").filter(Boolean)).toHaveLength(2);
  });

  it("redacts JSON records and keeps only serialisable data", () => {
    const rows = JSON.parse(toJson([base])) as Array<Record<string, unknown>>;
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain("Jane Doe");
    expect(JSON.stringify(rows)).not.toContain("PG-ABCDEF12");
    expect(rows[0]?.["classification"]).toBe("doxxing");
  });

  it("escapes quotes in CSV text", () => {
    const withQuote: ExportIncident = { ...base, narrative: 'He said "hello" to Jane Doe.' };
    const csv = toCsv([withQuote]);
    expect(csv).toContain('""hello""');
    expect(csv).not.toContain("Jane Doe");
  });
});
