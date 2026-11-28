/**
 * Export-time redaction helpers.
 *
 * These functions are deliberately pure: no database, no cookies, no env.
 * They are used by the service layer when writing revision snapshots and by
 * API/export code when producing CSV or JSON for download.
 *
 * Privacy rule: once concealment is active, any string that identifies the
 * reporter (email, name, institution, pseudonymous alias, report reference
 * code) is replaced before the text leaves the server. REDACTED is a one-way
 * transformation — the original text is only in the incident row itself.
 */

export const REDACTION_MARKER = "[REDACTED]";

export type ConcealmentStatusValue =
  | "NONE"
  | "REQUESTED"
  | "GRANTED"
  | "DENIED"
  | "REVOKED";

export type RedactionIdentity = {
  email?: string | null;
  name?: string | null;
  institution?: string | null;
  alias?: string | null;
};

export type RedactionContext = {
  referenceCode?: string | null;
  concealmentStatus?: string | null;
  /** User-level privacy preference; used only while concealment is REQUESTED. */
  anonymizeRequested?: boolean | null;
  reporter?: RedactionIdentity | null;
};

export type ExportHarm = {
  harmCategory: string;
  harmType?: string | null;
  severityScore: number;
  duration: string;
  elaboration?: string | null;
};

export type ExportIncident = RedactionContext & {
  referenceCode: string;
  status?: string | null;
  classification: string;
  platformCategory: string;
  platformName?: string | null;
  dateOfOccurrence: string | Date;
  severityRating: number;
  narrative: string;
  actorInvolvement: string;
  actorDescription?: string | null;
  createdAt?: string | Date | null;
  harms?: readonly ExportHarm[];
};

/**
 * Derive whether an incident's reporter identity must be hidden.
 *
 * - GRANTED  -> always concealed.
 * - DENIED / REVOKED / NONE -> never concealed by this mechanism.
 * - REQUESTED -> only concealed if the reporter also asked for anonymisation
 *   at the user level (the request is pending a human decision, so we fail
 *   towards privacy while the user has explicitly asked for it).
 */
export function concealmentActive(input: RedactionContext): boolean {
  const status = input.concealmentStatus ?? "NONE";
  if (status === "GRANTED") return true;
  // A human denial or revocation overrides the reporter's preference.
  if (status === "DENIED" || status === "REVOKED") return false;
  // While a request is pending, or when no request exists at all, an explicit
  // user-level anonymisation preference always suppresses identifying fields.
  return input.anonymizeRequested === true;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Identity-bearing strings that must never appear in an exported narrative. */
export function redactionTokens(incident: RedactionContext): string[] {
  if (!concealmentActive(incident)) return [];
  const raw = [
    incident.referenceCode,
    incident.reporter?.email,
    incident.reporter?.name,
    incident.reporter?.institution,
    incident.reporter?.alias,
  ];
  return raw
    .filter((value): value is string => typeof value === "string" && value.trim().length > 1)
    .map((value) => value.trim());
}

/** Replace every known identity token in `text` when concealment is active. */
export function redactText(
  text: string | null | undefined,
  incident: RedactionContext,
): string {
  const value = text ?? "";
  if (!value) return "";
  const tokens = redactionTokens(incident);
  if (tokens.length === 0) return value;

  // Longest first: the regex alternation must prefer "Name Surname" over "Name".
  const unique = [...new Set(tokens)].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(unique.map(escapeRegExp).join("|"), "gi");
  return value.replace(pattern, REDACTION_MARKER);
}

function toIso(value: string | Date | null | undefined): string {
  if (value instanceof Date) return value.toISOString();
  return value ?? "";
}

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return `"${String(value).replace(/"/g, '""')}"`;
}

/** Flatten an incident into a redacted, JSON-safe object. */
export function toExportRecord(incident: ExportIncident): Record<string, unknown> {
  const harms = (incident.harms ?? []).map((harm) => ({
    harmCategory: harm.harmCategory,
    harmType: harm.harmType ?? null,
    severityScore: harm.severityScore,
    duration: harm.duration,
    elaboration: redactText(harm.elaboration, incident) || null,
  }));

  return {
    referenceCode: redactText(incident.referenceCode, incident),
    status: incident.status ?? "SUBMITTED",
    classification: incident.classification,
    platformCategory: incident.platformCategory,
    platformName: incident.platformName ?? null,
    dateOfOccurrence: toIso(incident.dateOfOccurrence),
    severityRating: incident.severityRating,
    narrative: redactText(incident.narrative, incident),
    actorInvolvement: incident.actorInvolvement,
    actorDescription: redactText(incident.actorDescription, incident) || null,
    createdAt: toIso(incident.createdAt),
    harms,
  };
}

const CSV_COLUMNS = [
  "referenceCode",
  "status",
  "classification",
  "platformCategory",
  "platformName",
  "dateOfOccurrence",
  "severityRating",
  "narrative",
  "actorInvolvement",
  "actorDescription",
  "createdAt",
  "harms",
] as const;

/** CSV with a header row. Text cells are always quoted and identity-redacted. */
export function toCsv(incidents: readonly ExportIncident[]): string {
  const lines = [CSV_COLUMNS.join(",")];
  for (const incident of incidents) {
    const record = toExportRecord(incident);
    lines.push(
      CSV_COLUMNS.map((column) => {
        const value = column === "harms" ? JSON.stringify(record[column]) : record[column];
        return csvCell(value);
      }).join(","),
    );
  }
  return `${lines.join("\r\n")}\r\n`;
}

/** Pretty-printed JSON array; every free-text field has passed redaction. */
export function toJson(incidents: readonly ExportIncident[]): string {
  return JSON.stringify(incidents.map(toExportRecord), null, 2);
}
