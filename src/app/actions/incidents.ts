"use server";

import { revalidatePath } from "next/cache";
import { checkRateLimit } from "@/lib/rate-limit";
import { reportSubmissionSchema, reportUpdateSchema } from "@/lib/validation";
import { currentActor } from "@/lib/services/actor";
import {
  createIncident,
  deleteIncident,
  getIncidentForReporter,
  requestConcealment,
  updateIncident,
} from "@/lib/services/incident";
import {
  errorMessage,
  issuesToErrors,
  type ActionResult,
  type SubmitReportState,
} from "@/lib/services/types";

function textValue(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Harms arrive from the multi-step wizard as paired `severity_<category>` /
 * `duration_<category>` controls (the checkboxes themselves are uncontrolled).
 * A `harms` JSON array is also accepted for other clients and tests.
 */
function harmsValue(formData: FormData): unknown {
  const raw = formData.get("harms");
  if (typeof raw === "string" && raw.trim()) {
    try {
      return JSON.parse(raw);
    } catch {
      // Let Zod produce a structured validation error rather than throwing here.
      return raw;
    }
  }

  const perHarm: { category: string; severity: string; duration: string }[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("severity_") || typeof value !== "string") continue;
    const category = key.slice("severity_".length);
    const duration = formData.get(`duration_${category}`);
    if (category && typeof duration === "string" && duration.trim()) {
      perHarm.push({ category, severity: value, duration });
    }
  }
  if (perHarm.length > 0) return perHarm;

  const severity = formData.get("severity");
  const duration = formData.get("duration");
  if (typeof severity === "string" && typeof duration === "string" && severity && duration) {
    return [{ category: "other_harm", severity, duration }];
  }
  return undefined;
}

/** Map internal field names to the keys the wizard uses for client errors. */
const WIZARD_ERROR_KEYS: Record<string, string> = {
  platformCategory: "platform",
  dateOfOccurrence: "incidentDate",
  actorInvolvement: "actor",
  severityRating: "severity",
};

function wizardErrors(errors: Record<string, string>): Record<string, string> {
  const mapped: Record<string, string> = {};
  for (const [key, message] of Object.entries(errors)) {
    mapped[WIZARD_ERROR_KEYS[key] ?? key] = message;
  }
  return mapped;
}

function submissionFrom(formData: FormData): unknown {
  return {
    platformCategory: textValue(formData, "platformCategory"),
    platformName: textValue(formData, "platformName"),
    dateOfOccurrence: textValue(formData, "dateOfOccurrence"),
    classification: textValue(formData, "classification"),
    narrative: textValue(formData, "narrative"),
    actorInvolvement: textValue(formData, "actorInvolvement"),
    actorDescription: textValue(formData, "actorDescription"),
    severityRating: textValue(formData, "severityRating"),
    harms: harmsValue(formData),
    isAnonymous: formData.get("isAnonymous"),
    anonymizeRequested: formData.get("anonymizeRequested"),
    requestConcealment: formData.get("requestConcealment"),
    evidenceName: textValue(formData, "evidenceName"),
    evidenceMime: textValue(formData, "evidenceMime"),
    evidenceSize: textValue(formData, "evidenceSize"),
  };
}

function updateFrom(formData: FormData): unknown {
  return {
    platformCategory: textValue(formData, "platformCategory"),
    platformName: textValue(formData, "platformName"),
    dateOfOccurrence: textValue(formData, "dateOfOccurrence"),
    classification: textValue(formData, "classification"),
    narrative: textValue(formData, "narrative"),
    actorInvolvement: textValue(formData, "actorInvolvement"),
    actorDescription: textValue(formData, "actorDescription"),
    severityRating: textValue(formData, "severityRating"),
    harms: harmsValue(formData),
    anonymizeRequested: formData.get("anonymizeRequested"),
    requestConcealment: formData.get("requestConcealment"),
  };
}

export async function submitReport(
  _previousState: SubmitReportState,
  formData: FormData,
): Promise<SubmitReportState> {
  try {
    const actor = await currentActor();
    const limit = checkRateLimit({ route: "report:submit", userId: actor.userId, ip: actor.ip });
    if (!limit.allowed) {
      return { ok: false, error: `Too many submissions. Try again in ${limit.retryAfter} seconds.` };
    }

    const parsed = reportSubmissionSchema.safeParse(submissionFrom(formData));
    if (!parsed.success) {
      return { ok: false, errors: wizardErrors(issuesToErrors(parsed.error.issues)) };
    }

    const { incident, reporterToken } = await createIncident(parsed.data);
    revalidatePath("/");
    revalidatePath("/dashboard");
    return { ok: true, reference: incident.referenceCode, reporterToken };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

export async function updateReport(
  _previousState: SubmitReportState,
  formData: FormData,
): Promise<SubmitReportState> {
  try {
    const reference = textValue(formData, "reference");
    if (!reference) return { ok: false, errors: { reference: "Reference is required." } };

    const parsed = reportUpdateSchema.safeParse(updateFrom(formData));
    if (!parsed.success) {
      return { ok: false, errors: issuesToErrors(parsed.error.issues) };
    }

    const actor = await currentActor();
    const owned = await getIncidentForReporter(reference, actor);
    await updateIncident({
      incidentId: owned.id,
      changes: parsed.data,
      actor,
      reason: textValue(formData, "reason"),
    });

    revalidatePath("/dashboard");
    revalidatePath(`/incidents/${reference}`);
    return { ok: true, reference };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

export async function deleteReport(
  formData: FormData,
): Promise<ActionResult<{ reference: string }>> {
  try {
    const reference = textValue(formData, "reference");
    if (!reference) return { ok: false, error: "Reference is required." };
    const actor = await currentActor();
    await deleteIncident(reference, actor);
    revalidatePath("/dashboard");
    return { ok: true, reference };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

export async function requestConcealmentAction(
  formData: FormData,
): Promise<ActionResult<{ reference: string }>> {
  try {
    const reference = textValue(formData, "reference");
    if (!reference) return { ok: false, error: "Reference is required." };
    const actor = await currentActor();
    const updated = await requestConcealment(reference, actor);
    revalidatePath("/dashboard");
    revalidatePath(`/incidents/${reference}`);
    return { ok: true, reference: updated.referenceCode };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}
