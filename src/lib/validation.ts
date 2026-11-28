/**
 * Zod validation for report submission and editing.
 *
 * Every controlled field is checked against an explicit Set built from the
 * canonical taxonomy in `src/lib/taxonomy.ts`, so client-side tampering cannot
 * introduce an unknown category. Types are inferred from these schemas and
 * exported for the service layer.
 */

import { z } from "zod";
import { getServerEnv } from "./env";
import {
  ACTOR_CHOICES,
  DURATION_CHOICES,
  HARM_CATEGORIES,
  INCIDENT_CLASSIFICATIONS,
  PLATFORM_CATEGORIES,
} from "./taxonomy";

/** Build a strict enum whose accepted values come from an explicit Set. */
function taxonomyField<const T extends readonly string[]>(values: T, label: string) {
  const allowed: ReadonlySet<string> = new Set(values);
  return z
    .string()
    .refine((value): value is T[number] => allowed.has(value), `Choose a valid ${label}.`);
}

const emptyToUndefined = (value: unknown): unknown =>
  value === "" || value === null ? undefined : value;

function optionalText(max: number): z.ZodType<string | undefined> {
  return z.preprocess(emptyToUndefined, z.string().trim().max(max).optional());
}

const optionalBoolean = z.preprocess((value) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "on", "yes"].includes(normalized)) return true;
    if (["false", "0", "off", "no"].includes(normalized)) return false;
  }
  return value;
}, z.boolean().optional());

const booleanField = z.preprocess((value) => {
  if (value === undefined || value === null || value === "") return false;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "on", "yes"].includes(normalized)) return true;
    if (["false", "0", "off", "no"].includes(normalized)) return false;
  }
  return value;
}, z.boolean());

/** Coerce empty strings to undefined so FormData numbers behave predictably. */
export const optionalPositiveInt = z.preprocess(
  (value) => {
    if (value === "" || value === null || value === undefined) return undefined;
    if (typeof value === "string" && !value.trim()) return undefined;
    return value;
  },
  z.coerce.number().int().nonnegative().max(262_144).optional(),
);

export const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD.")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "Enter a real calendar date.");

export const platformCategorySchema = taxonomyField(
  PLATFORM_CATEGORIES.map((category) => category.value),
  "platform category",
);
export const classificationSchema = taxonomyField(
  INCIDENT_CLASSIFICATIONS.map((classification) => classification.value),
  "classification",
);
export const actorInvolvementSchema = taxonomyField(
  ACTOR_CHOICES.map((actor) => actor.value),
  "actor involvement",
);
export const harmCategorySchema = taxonomyField(
  HARM_CATEGORIES.map((harm) => harm.value),
  "harm category",
);
export const harmDurationSchema = taxonomyField(
  DURATION_CHOICES.map((duration) => duration.value),
  "harm duration",
);

export const severitySchema = z.coerce.number().int().min(1).max(4);

export const harmSchema = z.object({
  category: harmCategorySchema,
  severity: severitySchema,
  duration: harmDurationSchema,
  elaboration: optionalText(2_000),
});

export type HarmInput = z.infer<typeof harmSchema>;

export const reportSubmissionSchema = z.object({
  platformCategory: platformCategorySchema,
  platformName: optionalText(200),
  dateOfOccurrence: isoDateSchema,
  classification: classificationSchema,
  narrative: z
    .string()
    .trim()
    .min(40, "Please describe what happened in at least 40 characters.")
    .max(20_000, "Please keep the description under 20,000 characters."),
  actorInvolvement: actorInvolvementSchema,
  actorDescription: optionalText(2_000),
  severityRating: severitySchema,
  harms: z.array(harmSchema).min(1, "Select at least one harm.").max(20),
  isAnonymous: booleanField,
  anonymizeRequested: booleanField,
  requestConcealment: booleanField,
  evidenceName: optionalText(255),
  evidenceMime: optionalText(127),
  evidenceSize: optionalPositiveInt.refine(
    (size) => size === undefined || size <= getServerEnv().MAX_EVIDENCE_BYTES,
    "Evidence must be within the configured size limit.",
  ),
});

export type ReportSubmissionInput = z.infer<typeof reportSubmissionSchema>;

/** Editing never allows a reporter to pick their own moderation state. */
export const reportUpdateSchema = z
  .object({
    platformCategory: platformCategorySchema.optional(),
    platformName: optionalText(200),
    dateOfOccurrence: isoDateSchema.optional(),
    classification: classificationSchema.optional(),
    narrative: z
      .string()
      .trim()
      .min(40, "Please describe what happened in at least 40 characters.")
      .max(20_000)
      .optional(),
    actorInvolvement: actorInvolvementSchema.optional(),
    actorDescription: optionalText(2_000),
    severityRating: severitySchema.optional(),
    harms: z.array(harmSchema).min(1).max(20).optional(),
    anonymizeRequested: optionalBoolean,
    requestConcealment: optionalBoolean,
  })
  .refine(
    (value) => Object.values(value).some((field) => field !== undefined),
    "Provide at least one field to update.",
  );

export type ReportUpdateInput = z.infer<typeof reportUpdateSchema>;
