import { describe, expect, it } from "vitest";
import {
  reportSubmissionSchema,
  reportUpdateSchema,
  type ReportSubmissionInput,
} from "../../src/lib/validation";

const valid = {
  platformCategory: "social_media",
  platformName: "Example Social",
  dateOfOccurrence: "2026-01-15",
  classification: "doxxing",
  narrative: "My home address and phone number were posted in a public group chat by someone I know.",
  actorInvolvement: "known_person",
  actorDescription: "A former classmate",
  severityRating: "3",
  harms: [
    {
      category: "anxiety",
      severity: "2",
      duration: "ongoing",
      elaboration: "I check the group repeatedly every day.",
    },
  ],
  isAnonymous: "on",
  anonymizeRequested: "true",
  requestConcealment: "false",
  evidenceName: "screenshot.png",
  evidenceMime: "image/png",
  evidenceSize: "1024",
};

describe("reportSubmissionSchema", () => {
  it("accepts a complete submission and coerces FormData strings", () => {
    const parsed = reportSubmissionSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    const input: ReportSubmissionInput = parsed.data;
    expect(input.severityRating).toBe(3);
    expect(input.harms[0]?.severity).toBe(2);
    expect(input.isAnonymous).toBe(true);
    expect(input.anonymizeRequested).toBe(true);
    expect(input.requestConcealment).toBe(false);
    expect(input.evidenceSize).toBe(1024);
  });

  it("rejects an unknown taxonomy value", () => {
    const parsed = reportSubmissionSchema.safeParse({ ...valid, platformCategory: "intranet" });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some((issue) => issue.path[0] === "platformCategory")).toBe(true);
    }
  });

  it("rejects a narrative shorter than 40 characters", () => {
    const parsed = reportSubmissionSchema.safeParse({ ...valid, narrative: "Too short." });
    expect(parsed.success).toBe(false);
  });

  it("rejects impossible and non-ISO dates", () => {
    for (const dateOfOccurrence of ["2026-02-30", "15/01/2026", "2026-1-5", ""]) {
      expect(reportSubmissionSchema.safeParse({ ...valid, dateOfOccurrence }).success).toBe(false);
    }
  });

  it("rejects harm values outside the taxonomy", () => {
    const parsed = reportSubmissionSchema.safeParse({
      ...valid,
      harms: [{ ...valid.harms[0], category: "made_up_harm" }],
    });
    expect(parsed.success).toBe(false);
  });

  it("requires at least one harm and a severity from 1 to 4", () => {
    expect(reportSubmissionSchema.safeParse({ ...valid, harms: [] }).success).toBe(false);
    expect(reportSubmissionSchema.safeParse({ ...valid, severityRating: 5 }).success).toBe(false);
    expect(reportSubmissionSchema.safeParse({ ...valid, severityRating: 0 }).success).toBe(false);
  });

  it("rejects an oversized evidence payload", () => {
    expect(reportSubmissionSchema.safeParse({ ...valid, evidenceSize: 999_999 }).success).toBe(false);
  });
});

describe("reportUpdateSchema", () => {
  it("requires at least one field", () => {
    expect(reportUpdateSchema.safeParse({}).success).toBe(false);
  });

  it("allows a narrative-only edit without inventing defaults", () => {
    const parsed = reportUpdateSchema.safeParse({ narrative: valid.narrative });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.narrative).toBe(valid.narrative);
      expect(parsed.data.platformCategory).toBeUndefined();
    }
  });
});
